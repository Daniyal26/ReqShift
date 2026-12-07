"""Every call ReqShift makes through the Anthropic API goes through here.

One door, for three reasons:

  * cost: every response's token usage is added to the ledger of the analysis that
    made it, so a hosted run knows what it cost, and an operator can see it.
  * budget: an analysis that would cost more than REQSHIFT_JOB_BUDGET_USD stops
    before the next call, with a clear error, instead of running up a bill.
  * behaviour: the model, effort, timeouts, retries and refusal handling are set
    once, so the extraction and the nine audits cannot drift apart.

The Claude CLI path (extractor._run_cli) is unchanged and is not counted here: a
personal Claude Code subscription has no per-call price.
"""
import os
import threading

MODEL = os.environ.get("REQSHIFT_MODEL", "claude-opus-5-5")

# USD per million tokens: (input, output). Cache reads cost a tenth of input and
# cache writes a quarter more, which is how the API prices them.
PRICES = {
    "claude-opus-5-5": (4.00, 20.00),
    "claude-opus-5": (5.00, 25.00),
    "claude-opus-4-8": (5.00, 25.00),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-sonnet-5": (2.00, 10.00),
    "claude-haiku-5-5": (0.10, 0.50),
}

JOB_BUDGET_USD = float(os.environ.get("REQSHIFT_JOB_BUDGET_USD", "10"))
CALL_TIMEOUT = float(os.environ.get("REQSHIFT_CALL_TIMEOUT", "600"))
EXTRACT_TIMEOUT = float(os.environ.get("REQSHIFT_EXTRACT_TIMEOUT", "1800"))

_local = threading.local()
_lock = threading.Lock()
LEDGER = {}          # job id -> {"calls", "input", "output", "cache_read", "cache_write", "usd"}
_client_obj = None


class LLMError(RuntimeError):
    pass


class BudgetExceeded(LLMError):
    pass


def bind(job_id):
    """Charge calls made on this thread to `job_id` (None stops charging)."""
    _local.job = job_id


def current_job():
    return getattr(_local, "job", None)


def spend(job_id):
    with _lock:
        return dict(LEDGER.get(job_id) or {"calls": 0, "input": 0, "output": 0,
                                           "cache_read": 0, "cache_write": 0, "usd": 0.0})


def _cost(model, inp, out, cread, cwrite):
    pin, pout = PRICES.get(model, PRICES["claude-opus-5-5"])
    return (inp * pin + out * pout + cread * pin * 0.1 + cwrite * pin * 1.25) / 1e6


def _record(job, response):
    u = getattr(response, "usage", None)
    if u is None:
        return
    inp = int(getattr(u, "input_tokens", 0) or 0)
    out = int(getattr(u, "output_tokens", 0) or 0)
    cr = int(getattr(u, "cache_read_input_tokens", 0) or 0)
    cw = int(getattr(u, "cache_creation_input_tokens", 0) or 0)
    usd = _cost(getattr(response, "model", MODEL) or MODEL, inp, out, cr, cw)
    with _lock:
        row = LEDGER.setdefault(job, {"calls": 0, "input": 0, "output": 0,
                                      "cache_read": 0, "cache_write": 0, "usd": 0.0})
        row["calls"] += 1
        row["input"] += inp
        row["output"] += out
        row["cache_read"] += cr
        row["cache_write"] += cw
        row["usd"] = round(row["usd"] + usd, 4)


def _client():
    global _client_obj
    if _client_obj is None:
        import anthropic
        # The SDK retries connection errors, 408, 409, 429 and 5xx with backoff.
        _client_obj = anthropic.Anthropic(max_retries=3)
    return _client_obj


def call(prompt=None, *, system=None, messages=None, schema=None, max_tokens=32000,
         effort="high", timeout=None, model=None):
    """Send one request and return the text of the reply.

    `schema` constrains the reply to JSON (structured outputs). Streaming is used
    for every call: thinking is always on with the current model and counts against
    max_tokens, so a long extraction needs room, and a large non-streamed request
    can hit HTTP timeouts. Refusals on the main model fall back server-side
    (`fallbacks: "default"`); a refusal by the whole chain raises LLMError."""
    import anthropic
    job = current_job()
    if job is not None and spend(job)["usd"] >= JOB_BUDGET_USD:
        raise BudgetExceeded(
            "This analysis reached its AI budget of $%.2f, so it stopped before the "
            "next step. Raise REQSHIFT_JOB_BUDGET_USD to allow more." % JOB_BUDGET_USD)
    output_config = {"effort": effort}
    if schema is not None:
        output_config["format"] = {"type": "json_schema", "schema": schema}
    kwargs = dict(model=model or MODEL, max_tokens=max_tokens,
                  messages=messages or [{"role": "user", "content": prompt}],
                  output_config=output_config,
                  betas=["server-side-fallback-2026-07-01"], fallbacks="default")
    if system:
        kwargs["system"] = system
    try:
        client = _client().with_options(timeout=timeout or CALL_TIMEOUT)
        with client.beta.messages.stream(**kwargs) as stream:
            response = stream.get_final_message()
    except anthropic.AuthenticationError:
        raise LLMError("The Anthropic API rejected the key. Check ANTHROPIC_API_KEY.")
    except anthropic.RateLimitError:
        raise LLMError("The Anthropic API is rate limiting this account. Try again in "
                       "a few minutes.")
    except anthropic.APIStatusError as e:
        raise LLMError("The Anthropic API returned %s: %s" % (e.status_code, e.message))
    except anthropic.APIConnectionError:
        raise LLMError("Could not reach the Anthropic API. Check the network.")
    if job is not None:
        _record(job, response)
    if response.stop_reason == "refusal":
        raise LLMError("Claude declined this request (%s)."
                       % getattr(response.stop_details, "category", None))
    if response.stop_reason == "max_tokens":
        raise LLMError("The reply was cut off at %d tokens. The document may be too "
                       "long for one pass." % max_tokens)
    return "".join(b.text for b in response.content if b.type == "text")
