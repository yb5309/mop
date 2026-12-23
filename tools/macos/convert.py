"""Convert the local client's BLP icon format for WebKit."""
from pathlib import Path
from PIL import Image

out = Path('tmp/mac/icons')
out.mkdir(exist_ok=True)
files = list(Path('tmp/mac/blp').glob('*.blp'))
failed = 0
for path in files:
    try:
        with Image.open(path) as image:
            image.convert('RGB').save(out / (path.stem + '.jpg'), quality=91)
    except (OSError, ValueError, NotImplementedError) as error:
        failed += 1
        if failed <= 3:
            print(path, error)
print(f'{len(files)-failed}/{len(files)} icons converted')
