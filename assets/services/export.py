import glob, os
from PIL import Image
for f in glob.glob('D:/houseboy/assets/services/final/*.png'):
    n = os.path.basename(f)
    if n.startswith('_'): continue
    Image.open(f).resize((400, 400), Image.LANCZOS).save(f'D:/houseboy/apps/mobile/assets/services/{n[:-4]}.webp', 'WEBP', quality=86, method=6)
