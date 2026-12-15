import { describe, it, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../theme/ThemeContext';
import { useFolderStore } from '../store/folderStore';
import { useQuizStore } from '../store/quizStore';
import { expectNoA11yViolations } from '../test/a11y';
import ResidencyBank from './ResidencyBank';
import type { Quiz } from '../types';

function makeQuiz(id: string, title: string, folderId: string, qCount: number): Quiz {
  return {
    id,
    title,
    description: '',
    emoji: '🩺',
    color: 'blue',
    category: 'Cardiologie',
    folderId,
    tags: ['rezidentiat', 'rezidentiat-bank:banca-rez-v4'],
    createdAt: 1,
    questions: Array.from({ length: qCount }, (_, i) => ({
      id: `${id}-q${i + 1}`,
      text: `Întrebare ${i + 1}`,
      options: [
        { id: 'a', text: 'A', isCorrect: true },
        { id: 'b', text: 'B', isCorrect: false },
      ],
    })),
  };
}

describe('ResidencyBank a11y', () => {
  beforeEach(() => {
    const root = 'r-root';
    const disc = 'r-mi';
    const spec = 'r-cardio';
    useFolderStore.getState()._hydrate({
      folders: [
        { id: root, name: 'Rezidențiat', emoji: '🩺', color: 'blue', parentId: null, createdAt: 1 },
        { id: disc, name: 'Medicină internă', emoji: '📚', color: 'blue', parentId: root, createdAt: 1 },
        { id: spec, name: 'Cardiologie', emoji: '❤️', color: 'blue', parentId: disc, createdAt: 1 },
      ],
    });
    useQuizStore.getState()._hydrate({
      quizzes: [
        makeQuiz('q-ang', 'Angina pectorala', spec, 40),
        makeQuiz('q-fa', 'Fibrilatia atriala', spec, 20),
      ],
      sessions: [],
    });
  });

  it('nu are violări axe-core în lista de capitole', async () => {
    const { container } = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/rezidentiat/banca']}>
          <ResidencyBank />
        </MemoryRouter>
      </ThemeProvider>,
    );
    await expectNoA11yViolations(container);
  });

  it('nu are violări axe-core în capitolul deschis cu filtre și carduri de subcapitol', async () => {
    const { container } = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/rezidentiat/banca?capitol=10']}>
          <ResidencyBank />
        </MemoryRouter>
      </ThemeProvider>,
    );
    await expectNoA11yViolations(container);
  });
});
