"""Sayssy photo text remover.
Pulls product/category photos from the web app, detects printed text (design numbers,
catalogue captions, labels) with EasyOCR, removes it with OpenCV inpainting, and posts
the cleaned photos back. Originals are kept by the web app so admin can restore them.
"""
import io, os, re, sys, time
import cv2, numpy as np, requests, easyocr

BASE = os.environ['WEB_URL'].rstrip('/')
TOKEN = os.environ['INTERNAL_TOKEN']
H = {'x-internal-token': TOKEN}
reader = easyocr.Reader(['en'], gpu=False, verbose=False)
print('[cleaner] model loaded', flush=True)


def detect(im):
    out = []
    for mag, minc in ((1.0, 0.3), (2.2, 0.45)):
        for (pts, txt, conf) in reader.readtext(im, text_threshold=0.45, low_text=0.3, link_threshold=0.3, mag_ratio=mag, width_ths=0.7):
            t = txt.strip()
            alnum = len(re.findall(r'[A-Za-z0-9]', t))
            if alnum < 2 or conf < minc:
                continue
            if alnum / max(1, len(t.replace(' ', ''))) < 0.7:
                continue
            out.append(cv2.boundingRect(np.array(pts, np.int32)))
    return out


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
    for _ in range(2):
        boxes = detect(im)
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
            print(f'[cleaner] ALL DONE ({done} items processed). Sleeping.', flush=True)
            time.sleep(3600); continue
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
