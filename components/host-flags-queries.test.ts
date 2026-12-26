import fs from 'fs';
import path from 'path';

const findSourceFiles = (directory: string): string[] =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return findSourceFiles(entryPath);
    }
    return /(?<!\.test)\.tsx?$/.test(entry.name) ? [entryPath] : [];
  });

/** The hosts of every selection of a field, in order */
const getSelectedHosts = (source: string, field: string): string[] =>
  Array.from(source.matchAll(new RegExp(`\\b${field}\\(host: (\\{[^}]*\\})\\)`, 'g')), match => match[1]).sort();

describe('host flags in GraphQL queries', () => {
  // Avatars show both: a query with only the notes would make blocked accounts look unflagged
  it('fetches the blocks wherever it fetches the notes', () => {
    const selections = findSourceFiles(__dirname)
      .map(file => ({ file, source: fs.readFileSync(file, 'utf8') }))
      .map(({ file, source }) => ({
        file: path.relative(__dirname, file),
        notes: getSelectedHosts(source, 'fiscalHostNote'),
        blocks: getSelectedHosts(source, 'hostBlocks'),
      }))
      .filter(({ notes }) => notes.length);

    expect(selections.length).toBeGreaterThan(0);
    for (const { file, notes, blocks } of selections) {
      expect({ file, blocks }).toEqual({ file, blocks: notes });
    }
  });
});
