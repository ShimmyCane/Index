"""Puts the mockups from mockups.js into overview sheets for review. Usage: python3 mockup_sheets.py <folder>"""
import os, sys
from PIL import Image

def sheet(paths, out, height, cols=4):
    ims = [Image.open(p).convert('RGB') for p in paths]
    ims = [i.resize((int(i.width * height / i.height), height)) for i in ims]
    rows = [ims[i:i + cols] for i in range(0, len(ims), cols)]
    width = max(sum(i.width for i in r) + 10 * (len(r) - 1) for r in rows)
    total = sum(max(i.height for i in r) + 10 for r in rows)
    canvas = Image.new('RGB', (width, total), (255, 255, 255))
    y = 0
    for r in rows:
        x = 0
        for i in r:
            canvas.paste(i, (x, y)); x += i.width + 10
        y += max(i.height for i in r) + 10
    canvas.save(out)
    return out

def main(folder):
    files = sorted(f for f in os.listdir(folder) if f.endswith('.png') and f.startswith(('phone-', 'tablet-', 'v1-')))
    phone = [os.path.join(folder, f) for f in files if f.startswith('phone-')]
    tablet = [os.path.join(folder, f) for f in files if f.startswith('tablet-')]
    v1 = [os.path.join(folder, f) for f in files if f.startswith('v1-')]
    outs = []
    if phone: outs.append(sheet(phone[:4], os.path.join(folder, 'sheet-phone-1.png'), 900))
    if len(phone) > 4: outs.append(sheet(phone[4:], os.path.join(folder, 'sheet-phone-2.png'), 900))
    if tablet: outs.append(sheet(tablet[:4], os.path.join(folder, 'sheet-tablet-1.png'), 700))
    if len(tablet) > 4: outs.append(sheet(tablet[4:], os.path.join(folder, 'sheet-tablet-2.png'), 700))
    if v1: outs.append(sheet(v1, os.path.join(folder, 'sheet-v1.png'), 900))
    print('\n'.join(outs))

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'mockups')
