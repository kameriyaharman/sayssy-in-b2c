FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu
RUN pip install --no-cache-dir easyocr opencv-python-headless requests
# Pre-download EasyOCR models at build time
RUN python -c "import easyocr; easyocr.Reader(['en'], gpu=False, verbose=False)"
ENV OMP_NUM_THREADS=6 MKL_NUM_THREADS=6 THREADS=6
WORKDIR /app
COPY clean.py .
CMD ["python", "-u", "clean.py"]
