import { describe, expect, it } from 'vitest';
import { readCommand } from './command.js';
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

  it('allows small typos', () => {
    expect(read('change jujutsu kaisne to planned')).toEqual(['jujutsu kaisen', { progress: 'planned' }]);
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
    expect(read('change naruto to finished')).toBe('I couldn\'t find "naruto" on your list');
    expect(read('hyouka is not finished')).toMatch("couldn't find");
    expect(read("don't change hyouka to finished")).toMatch("couldn't find");
    expect(read('blue box and hyouka are finished')).toMatch("couldn't find");
    expect(read('remove hyouka')).toMatch('Try something like');
    expect(read('')).toMatch('Try something like');
    expect(read('solo leveling is finished')).toMatch('already');
  });
});
