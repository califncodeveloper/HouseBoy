# Remove Flow's corner sparkle (user-approved) by inpainting, resize to 768, save to final/<slug>.png
import glob, os, cv2, numpy as np
base = 'D:/houseboy/assets/services'
for f in sorted(glob.glob(f'{base}/raw/flow-*.png')):
    slug = os.path.basename(f)[5:-4]
    im = cv2.imread(f)
    mask = np.zeros(im.shape[:2], np.uint8)
    cv2.circle(mask, (853, 852), 50, 255, -1)
    im = cv2.inpaint(im, mask, 9, cv2.INPAINT_TELEA)
    im = cv2.resize(im, (768, 768), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{base}/final/{slug}.png', im)
    print(slug)
