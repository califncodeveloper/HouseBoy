import sys, glob, os, shutil
from PIL import Image
slug = sys.argv[1]
src = max(glob.glob(os.path.expanduser('~/Downloads/Gemini_Generated_Image_*.png')), key=os.path.getmtime)
base = 'D:/houseboy/assets/services'
shutil.copy(src, f'{base}/raw/{slug}.png')
im = Image.open(src).convert('RGB')
im.crop((130, 200, 870, 940)).resize((768, 768), Image.LANCZOS).save(f'{base}/final/{slug}.png', optimize=True)
print('ok', slug, os.path.getsize(f'{base}/final/{slug}.png')//1024, 'KB')
