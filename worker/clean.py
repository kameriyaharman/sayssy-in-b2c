"""Sayssy photo text remover.
Pulls product/category photos from the web app, detects printed text (design numbers,
catalogue captions, labels) with EasyOCR, removes it with OpenCV inpainting, and posts
the cleaned photos back. Originals are kept by the web app so admin can restore them.
"""
import io, os, re, sys, time
import torch
torch.set_num_threads(int(os.environ.get('THREADS', '6')))
import cv2, numpy as np, requests, easyocr

BASE = os.environ['WEB_URL'].rstrip('/')
TOKEN = os.environ['INTERNAL_TOKEN']
H = {'x-internal-token': TOKEN}
cv2.setNumThreads(2)
reader = easyocr.Reader(['en'], gpu=False, verbose=False)
print('[cleaner] model loaded', flush=True)


def _ocr(img, mag, canvas, ox=0, oy=0, scale=1.0, minc=0.3):
    out = []
    for (pts, txt, conf) in reader.readtext(img, text_threshold=0.45, low_text=0.3, link_threshold=0.3, mag_ratio=mag, width_ths=0.7, canvas_size=canvas):
        t = txt.strip()
        alnum = len(re.findall(r'[A-Za-z0-9]', t))
        if alnum < 2 or conf < minc:
            continue
        if alnum / max(1, len(t.replace(' ', ''))) < 0.7:
            continue
        x, y, w, h = cv2.boundingRect(np.array(pts, np.int32))
        out.append((int(x / scale) + ox, int(y / scale) + oy, int(w / scale), int(h / scale)))
    return out


def find_labels(im):
    """Classic CV: small white/solid rectangular tags holding dark text (design-number labels)."""
    Hh, W = im.shape[:2]
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    white = ((hsv[..., 2] > 228) & (hsv[..., 1] < 32)).astype(np.uint8) * 255
    white = cv2.morphologyEx(white, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    cnts, _ = cv2.findContours(white, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    gray = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    out = []
    for c in cnts:
        x, y, w, h = cv2.boundingRect(c)
        if not (0.025 * W <= w <= 0.35 * W and 0.008 * Hh <= h <= 0.07 * Hh):
            continue
        if not (1.8 <= w / h <= 9):
            continue
        if not (y < 0.3 * Hh or y + h > 0.85 * Hh):
            continue
        if cv2.contourArea(c) / (w * h) < 0.5:
            continue
        inner = gray[y + 2:y + h - 2, x + 2:x + w - 2]
        if inner.size == 0:
            continue
        dark = (inner < 140).mean()
        if 0.04 <= dark <= 0.5:
            out.append((x, y, w, h))
    return out


def detect(im):
    Hh, W = im.shape[:2]
    scale = min(1.0, 960 / max(Hh, W))
    small = cv2.resize(im, (int(W * scale), int(Hh * scale)), interpolation=cv2.INTER_AREA) if scale < 1 else im
    out = []
    for (pts, txt, conf) in reader.readtext(small, text_threshold=0.45, low_text=0.3, link_threshold=0.3, mag_ratio=1.3, width_ths=0.7, canvas_size=1400):
        t = txt.strip()
        alnum = len(re.findall(r'[A-Za-z0-9]', t))
        if alnum < 2 or conf < 0.3:
            continue
        if alnum / max(1, len(t.replace(' ', ''))) < 0.7:
            continue
        x, y, w, h = cv2.boundingRect(np.array(pts, np.int32))
        out.append((int(x / scale), int(y / scale), int(w / scale), int(h / scale)))
    return out + find_labels(im)


def grow_label(im, mask, x, y, w, h):
    Hh, W = im.shape[:2]
    X0, Y0 = max(0, x - w), max(0, y - 2 * h)
    X1, Y1 = min(W, x + 2 * w), min(Hh, y + 3 * h)
    roi = im[Y0:Y1, X0:X1]
    if roi.size == 0 or h <= 0:
        return
    ring = np.concatenate([im[max(0, y - 3):y, x:x + w].reshape(-1, 3), im[y + h:min(Hh, y + h + 3), x:x + w].reshape(-1, 3)])
    if len(ring) < 5:
        return
    base = np.median(ring, axis=0)
    if np.std(ring, axis=0).mean() > 18:
        return
    flat = (np.abs(roi.astype(int) - base).sum(axis=2) < 40).astype(np.uint8)
    _, lab = cv2.connectedComponents(flat)
    cy, cx = min(roi.shape[0] - 1, (y - Y0) + h + 1), min(roi.shape[1] - 1, (x - X0) + w // 2)
    l = lab[cy, cx]
    if l == 0:
        return
    comp = lab == l
    if comp.sum() > 0.6 * roi.shape[0] * roi.shape[1]:
        return
    mask[Y0:Y1, X0:X1][comp] = 255


def clean(im):
    Hh, W = im.shape[:2]
    touched = False
    for rnd in range(2):
        boxes = detect(im)
        if rnd == 1 and not boxes:
            break
        if not boxes:
            break
        mask = np.zeros((Hh, W), np.uint8)
        for (x, y, w, h) in boxes:
            pad = max(4, int(h * 0.4))
            cv2.rectangle(mask, (x - pad, y - pad), (x + w + pad, y + h + pad), 255, -1)
            grow_label(im, mask, x, y, w, h)
        mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
        im = cv2.inpaint(im, mask, 9, cv2.INPAINT_TELEA)
        touched = True
    return im, touched


def fetch(url):
    r = requests.get(url if url.startswith('http') else BASE + url, timeout=60)
    r.raise_for_status()
    arr = np.frombuffer(r.content, np.uint8)
    return cv2.imdecode(arr, cv2.IMREAD_COLOR)


def main():
    done = 0
    while True:
        try:
            q = requests.get(f'{BASE}/api/internal/clean-queue?limit=10', headers=H, timeout=60).json()
        except Exception as e:
            print('[cleaner] queue error', e, flush=True); time.sleep(30); continue
        items = q.get('items', [])
        if not items:
            print(f'[cleaner] ALL DONE ({done} items processed). Exiting — redeploy this service to clean newly added photos.', flush=True)
            sys.exit(0)
        for it in items:
            files = {}
            for i, url in enumerate(it['images']):
                if not url or url.endswith('.mp4'):
                    continue
                try:
                    im = fetch(url)
                    if im is None:
                        continue
                    out, touched = clean(im)
                    if touched:
                        ok, buf = cv2.imencode('.jpg', out, [cv2.IMWRITE_JPEG_QUALITY, 93])
                        files[f'img_{i}'] = (f'{i}.jpg', io.BytesIO(buf.tobytes()), 'image/jpeg')
                except Exception as e:
                    print('[cleaner] image error', url, e, flush=True)
            try:
                r = requests.post(f'{BASE}/api/internal/clean-result', headers=H, data={'type': it['type'], 'id': it['id']}, files=files, timeout=120)
                done += 1
                print(f"[cleaner] {it['type']} {it['id']} cleaned {len(files)}/{len(it['images'])} — remaining ~{q.get('remaining')}", flush=True)
            except Exception as e:
                print('[cleaner] post error', e, flush=True)


if __name__ == '__main__':
    main()
