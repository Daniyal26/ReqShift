# ReqShift backend for the hosted pilot. The website itself is served by Vercel,
# which forwards /api/* here (see docs/DEPLOY.md).
FROM python:3.12-slim

# DejaVu: a Unicode font for the PDF exports. git: to fetch the GoalShift solver.
RUN apt-get update && apt-get install -y --no-install-recommends git fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

# The solver engine lives in the public GoalShift repository.
RUN git clone --depth 1 -b smt-and-threshold-cardinalities \
        https://github.com/Daniyal26/GoalShift.git /opt/GoalModelTool
ENV GOALSHIFT_DIR=/opt/GoalModelTool

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY *.py ./
COPY examples ./examples
COPY fixtures ./fixtures

# Analyses and uploaded PDFs go on a volume so a restart or redeploy keeps them.
ENV REQSHIFT_DATA_DIR=/data \
    REQSHIFT_HOST=0.0.0.0 \
    PORT=8020 \
    PYTHONUNBUFFERED=1
VOLUME ["/data"]
EXPOSE 8020

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD python -c "import urllib.request,os;urllib.request.urlopen('http://127.0.0.1:%s/api/backends' % os.environ.get('PORT','8020'),timeout=4)"

CMD ["python", "app.py", "--no-open"]
