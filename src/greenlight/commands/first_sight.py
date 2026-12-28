"""Do strangers who were told nothing say, in their own words, what you meant? No film is sent without it.

    greenlight first-sight FILM                          what is missing, and the next step
    greenlight first-sight FILM meant "sentence" "what comes before it" "what comes after it"
                                                         seal it, best before the film is made
    greenlight first-sight FILM show                     sheets of stills and the words for the strangers
    greenlight first-sight FILM said ANSWER.txt          one stranger's answer, whole ( - reads it from the pipe)
    greenlight first-sight FILM judged ANSWER.txt        what the reader said who compared
    greenlight first-sight FILM goes "why"               only after `partly`: why it goes all the same
    greenlight first-sight PICTURE look                  one stranger, one look, no page

A stranger is a fresh agent, or a person, who has read nothing of this production. An agent that is handed the memory of the
house is none. Your own words for them: a page `production/checks/strangers.md` with the parts Stranger, Reader, First sheet, How to ask."""
import shutil
import sys
import tempfile
from pathlib import Path

from greenlight.commands._sight import page_of, shut
from greenlight.commands._strangers import ask_reader, ask_strangers, ask_one
from greenlight.core import sight
from greenlight.core.pages import count, one_line, top
from greenlight.disk import Refusal, mark, read, write

HEAD = ('what strangers who were told nothing saw in this film, beside what we meant', 'raw',
        'recorded; they saw stills in order and read the sound in words; they saw no motion', 'written by greenlight first-sight')


def arguments(parser):
    parser.add_argument('film')
    parser.add_argument('step', nargs='?', default='next', choices=('next', 'meant', 'show', 'said', 'judged', 'goes', 'look'))
    parser.add_argument('words', nargs='*')


def run(production, args):
    name = production.rel(args.film)
    film = production.top / name
    if args.step not in ('next', 'meant') and not film.is_file():
        raise Refusal(f'{args.film}: no such file.')
    steps = dict(next=next_step, meant=meant, show=show, said=said, judged=judged, goes=goes, look=look)
    return steps[args.step](production, film, name, *args.words)


def same_film(page, film):
    return film.is_file() and sight.film_mark(page) == mark(film)


def next_step(production, film, name):
    page = read(page_of(film))
    call = f'greenlight first-sight {name}'
    asked, wanted = len(sight.strangers(page)), production.settings['strangers']
    if not sight.line(page, 'meant'):
        print(f'Seal what you meant: {call} meant "what a stranger will say they saw" "what comes before it" "what comes after it"')
    elif not film.is_file():
        print('Sealed. The film is not there yet.')
    elif not same_film(page, film):
        print(f'No stranger has seen this film: {call} show')
    elif asked < wanted:
        print(f'{asked} of {wanted} strangers have answered: {call} said ANSWER.txt')
    elif not sight.line(page, 'verdict'):
        print(ask_reader(production, page, call))
    else:
        reason = shut(production, film, name)
        print(reason or 'It may go to the patron.')
        return bool(reason)


def meant(production, film, name, sentence='', before='', after=''):
    if not (sentence and before and after):
        raise Refusal('Three things: what a stranger will say they saw, what comes before it, what comes after it.')
    if count(sentence) > sight.LONGEST:
        raise Refusal(f'{count(sentence)} words. One plain sentence a stranger could say, {sight.LONGEST} at most.')
    page = read(page_of(film))
    if sight.strangers(page) and same_film(page, film):
        raise Refusal('Strangers have answered already. A sentence changed to fit their answers is worth nothing: change the film.')
    moment = 'after' if film.is_file() else 'before'
    write(page_of(film), top(*HEAD, f'First sight: {film.stem}') +
          f'- meant: {one_line(sentence)}\n- before it: {one_line(before)}\n- after it: {one_line(after)}\n'
          f'- sealed: {production.now()}, {moment} the film was made\n')
    print(f'Sealed in {production.shown(page_of(film))}')


def show(production, film, name):
    page = read(page_of(film))
    if not sight.line(page, 'meant'):
        raise Refusal('First seal what you meant: ' + f'greenlight first-sight {name} meant "sentence" "before" "after"')
    if sight.line(page, 'verdict') and same_film(page, film):
        raise Refusal('Strangers have spoken about this very film. Nobody is asked until the answer pleases: change the film.')
    words = ask_strangers(production, film, production.settings['strangers'], name)
    write(page_of(film), sight.put(sight.begun_anew(page), 'film', f'`{name}` {mark(film)}'))
    print(words)


def said(production, film, name, source='-'):
    page, words, wanted = read(page_of(film)), answer_from(source), production.settings['strangers']
    if not same_film(page, film):
        raise Refusal(f'They saw another film. First: greenlight first-sight {name} show')
    number = len(sight.strangers(page)) + 1
    if number > wanted:
        raise Refusal(f'{wanted} strangers have answered; that is all of them.')
    if count(words) < 25:
        raise Refusal('That is no whole answer.')
    page = sight.with_answer(page, f'Stranger {number}', words)
    write(page_of(film), page)
    print(f'{number} of {wanted} written down.')
    if number == wanted:
        print(ask_reader(production, page, f'greenlight first-sight {name}'))


def judged(production, film, name, source='-'):
    page, words, wanted = read(page_of(film)), answer_from(source), production.settings['strangers']
    if len(sight.strangers(page)) < wanted:
        raise Refusal(f'{len(sight.strangers(page))} of {wanted} strangers have answered.')
    if sight.line(page, 'verdict'):
        raise Refusal('This film was compared already.')
    found = sight.reader_says(words)
    if not found:
        raise Refusal('The reader must end with a line "WORD: same", "partly" or "no", and a line "NOBODY SAW: ..."')
    page = sight.put(sight.put(page, 'verdict', found[0]), 'nobody saw', found[1])
    write(page_of(film), sight.with_answer(page, 'The reader who compared', words))
    return next_step(production, film, name)


def goes(production, film, name, *why):
    page, why = read(page_of(film)), one_line(' '.join(why))
    if sight.line(page, 'verdict') != 'partly':
        raise Refusal('Only a film that strangers saw partly goes by a word of yours.')
    if count(why) < 6:
        raise Refusal('Say in a whole sentence why it goes all the same.')
    write(page_of(film), sight.put(page, 'goes all the same', why))
    return next_step(production, film, name)


def look(production, picture, name):
    folder = Path(tempfile.mkdtemp(prefix='look-'))
    print(ask_one(production, shutil.copyfile(picture, folder / f'1{picture.suffix}')))


def answer_from(source):
    text = sys.stdin.read() if source == '-' else read(source)
    if not text.strip():
        raise Refusal('There is no answer in it.')
    return text
