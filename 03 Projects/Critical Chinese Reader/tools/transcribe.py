#!/usr/bin/env python3
"""Critical Chinese Reader: write the words of recorded notes that have none yet.

  python3 -I tools/transcribe.py --model <folder of a faster-whisper model> [--dry]

Reads ccr_voice_notes, fetches each sound from the private bucket ccr-voice, runs Whisper on this machine (no sound goes to a
speech company) and saves the words. A note that a person has written words for, or deleted, is never touched.
Setup: pip install faster-whisper "av<17" (newer av breaks faster-whisper 1.2.1); model e.g. Systran/faster-whisper-small, kept outside the repo.
Key: in a Claude cloud session the proxy signs the requests. Elsewhere set CCR_KEY in the shell, never in a file here.
It prints ids and lengths only: the words are private.
"""
import argparse, io, json, os, sys, urllib.parse, urllib.request
from datetime import datetime, timezone

URL = 'https://twvqvutrcobedvuhnzxq.supabase.co'
KEY = os.environ.get('CCR_KEY', 'set-by-proxy')


def call(method, path, body=None):
    head = {'apikey': KEY, 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation'}
    req = urllib.request.Request(URL + path, method=method, headers=head, data=json.dumps(body).encode() if body is not None else None)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def words(model, sound, lang, quote):
    """The words of one note. The writer's words it was dropped on are a hint, so a quoted Chinese word is heard as one."""
    segs, info = model.transcribe(io.BytesIO(sound), language=lang if lang in ('en', 'zh') else None, vad_filter=True,
                                  initial_prompt=quote[:60] or None, condition_on_previous_text=False)
    return ''.join(s.text for s in segs).strip(), info.language


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', required=True)
    ap.add_argument('--dry', action='store_true', help='list the notes that wait, change nothing')
    a = ap.parse_args()
    rows = json.loads(call('GET', '/rest/v1/ccr_voice_notes?select=id,storage_path,lang,quote,seconds&source=eq.sound&transcript=eq.'
                                  '&transcript_by=eq.&deleted_at=is.null&storage_path=not.is.null&order=created_at'))
    print(len(rows), 'notes wait for words')
    if a.dry or not rows:
        return 0
    from faster_whisper import WhisperModel
    model, bad = WhisperModel(a.model, device='cpu', compute_type='int8'), 0
    for r in rows:
        try:
            text, lang = words(model, call('GET', '/storage/v1/object/authenticated/ccr-voice/' + r['storage_path']), r['lang'], r['quote'])
            if not text:
                print(r['id'], 'no speech heard; left for a person'); continue
            now = datetime.now(timezone.utc).isoformat()
            done = json.loads(call('PATCH', '/rest/v1/ccr_voice_notes?id=eq.' + urllib.parse.quote(r['id']) + '&transcript=eq.&transcript_by=eq.&deleted_at=is.null',
                                   {'transcript': text, 'transcript_by': 'whisper', 'lang': r['lang'] or (lang if lang in ('en', 'zh') else ''), 'updated_at': now}))
            print(r['id'], f"{r['seconds']} s", f'{len(text)} characters' if done else 'changed meanwhile; left alone')
        except Exception as e:                      # one broken file must not stop the others
            bad += 1; print(r['id'], 'FAILED', type(e).__name__, e, file=sys.stderr)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
