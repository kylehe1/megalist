import { describe, expect, it } from 'vitest';
import { exampleCommands, readCommand } from './command.js';
import items from './data/anime.json';

const read = (text, selected) => {
  const { item, changes, problem } = readCommand(items, text, selected);
  return problem ?? [item.title, changes];
};

describe('readCommand', () => {
  it.each([
    ['hey, change Blue Box to finished!', 'blue box', { progress: 'finished' }],
    ['I finished hyouka', 'hyouka', { progress: 'finished' }],
    ["i'm watching hyouka", 'hyouka', { progress: 'in progress' }],
    ['change frieren to in progress', "frieren: beyond journey's end", { progress: 'in progress' }],
    ['change solo leveling series to end', 'solo leveling', { series: 'ended' }],
    ['dandadan is unlikely to continue', 'dandadan', { series: 'unlikely' }],
    ['move kiznaiver to romance', 'kiznaiver', { category: 'romance' }],
    ['add your name to favorites', 'your name', { favorite: true }],
    ['chainsaw man is not out yet', 'chainsaw man', { progress: 'unreleased' }],
  ])('%s', (text, title, changes) => expect(read(text)).toEqual([title, changes]));

  it('is not confused by titles made of command words', () => {
    expect(read('change i want to end this love game to planned')).toEqual(['i want to end this love game', { progress: 'planned' }]);
    expect(read('my hero academia is planned')).toEqual(['my hero academia', { progress: 'planned' }]);
    expect(read('change my dress up darling to planned')).toEqual(['my dress up darling', { progress: 'planned' }]);
  });

  it('asks before trusting a typo', () => {
    const { problem, choices } = readCommand(items, 'change jujutsu kaisne to planned');
    expect(problem).toBe('Did you mean this one?');
    expect(choices).toMatchObject([{ item: { title: 'jujutsu kaisen' }, changes: { progress: 'planned' } }]);
  });

  const hyouka = items.find((item) => item.title === 'hyouka');
  it.each([
    "Hey, I'm watching this right now", "I'm watching this now", "I'm watching Hyouka right now", 'I am watching Hyouka',
    "I'm watching this at the moment", 'Just started Hyouka', 'right now i am currently watching hyouka', 'hyouka is in progress right now',
    'watching this show', "I've been watching hyouka",
  ])('%s', (text) => expect(read(text, hyouka)).toEqual(['hyouka', { progress: 'in progress' }]));

  it.each([
    ['I finished it', { progress: 'finished' }],
    ["I'm done with Hyouka", { progress: 'finished' }],
    ['I finished hyouka last night', { progress: 'finished' }],
    ['Mark this as a favorite', { favorite: true }],
  ])('%s', (text, changes) => expect(read(text, hyouka)).toEqual(['hyouka', changes]));

  it('needs a selected title for "this"', () => {
    expect(read("Hey, I'm watching this right now")).toMatch('Which title?');
  });

  it('offers a choice when several titles fit', () => {
    const { problem, choices } = readCommand(items, 'I finished blue');
    expect(problem).toBe('Which one?');
    expect(choices.map(({ item, same }) => [item.title, same])).toEqual([['blue box', false], ['blue lock', true]]);
  });

  it('offers the other statuses after "not"', () => {
    for (const text of ["I'm not watching this", "don't change hyouka to in progress"]) {
      const { item, problem, choices } = readCommand(items, text, hyouka);
      expect(item).toBeUndefined();
      expect(problem).toBe('What should hyouka be?');
      expect(choices.map(({ changes }) => changes.progress)).toEqual(['finished', 'unreleased']); // it is planned already
    }
  });

  it('gives examples that work', () => {
    for (const selected of [undefined, hyouka]) {
      const examples = exampleCommands(items, selected);
      expect(examples).toHaveLength(3);
      for (const text of examples) expect(readCommand(items, text, selected).changes).toBeDefined();
    }
    expect(exampleCommands([])).toEqual([]);
  });

  it('knows what "this" is', () => {
    expect(read('change this title to finished', items[3])).toEqual(['fire force', { progress: 'finished' }]);
    expect(read('change this to finished')).toMatch('Which title?');
  });

  it('removes favorites', () => {
    const starred = [{ ...items[0], favorite: true }];
    expect(readCommand(starred, 'remove my hero academia from favorites').changes).toEqual({ favorite: false });
  });

  it('changes nothing when unsure', () => {
    expect(read('change love to finished')).toMatch('Which one?');
    expect(read('change naruto to finished')).toMatch('I couldn\'t find "naruto"');
    expect(read('blue box and hyouka are finished')).toMatch('One change to one title');
    expect(read('hyouka is finished and ended')).toMatch('One change to one title');
    expect(read('remove hyouka')).toMatch('Say what to change');
    expect(read('')).toMatch('Say what to change');
    expect(read('solo leveling is finished')).toMatch('already');
  });
});
