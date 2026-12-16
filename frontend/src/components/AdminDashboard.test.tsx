import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import {
  AdminDashboard,
} from './AdminDashboard';

import type {
  AuthenticatedUser,
} from '../types/auth';

// ==========================================
// Имитация административных справочников
// ==========================================

vi.mock('./AdminClassrooms', () => ({
  AdminClassrooms: () => (
    <section aria-label="Управление аудиториями">
      <h2>Аудитории</h2>
    </section>
  ),
}));

vi.mock('./AdminDisciplines', () => ({
  AdminDisciplines: () => (
    <section aria-label="Управление дисциплинами">
      <h2>Дисциплины</h2>
    </section>
  ),
}));

vi.mock('./AdminTeachers', () => ({
  AdminTeachers: () => (
    <section aria-label="Управление преподавателями">
      <h2>Преподаватели</h2>
    </section>
  ),
}));

vi.mock('./AdminEducationalPrograms', () => ({
  AdminEducationalPrograms: () => (
    <section aria-label="Управление образовательными программами">
      <h2>Образовательные программы</h2>
    </section>
  ),
}));

vi.mock('./AdminScheduleEditor', () => ({
  AdminScheduleEditor: ({ archiveOnly = false, onInteractionLockChange }: { archiveOnly?: boolean; onInteractionLockChange?: (locked: boolean) => void }) => <section aria-label={archiveOnly ? 'Архив расписаний' : 'Редактор расписания'}><button type="button" onClick={() => onInteractionLockChange?.(true)}>Тест: блокировка перехода</button><button type="button" onClick={() => onInteractionLockChange?.(false)}>Тест: снять блокировку</button></section>,
}));

vi.mock('./AdminAcademicPeriods', () => ({
  AdminAcademicPeriods: () => <section aria-label="Управление учебными периодами"><h2>Учебные годы</h2></section>,
}));

vi.mock('./AdminGroupAcademicYears', () => ({
  AdminGroupAcademicYears: () => <section aria-label="Управление группами по учебным годам"><h2>Группы по учебным годам</h2></section>,
}));

vi.mock('./AdminStudyGroups', () => ({
  AdminStudyGroups: () => (
    <section aria-label="Управление учебными группами и подгруппами">
      <h2>Учебные группы и подгруппы</h2>
    </section>
  ),
}));

// ==========================================
// Тестовые данные
// ==========================================

const user: AuthenticatedUser = {
  id: 1,
  username: 'test-admin',
  fullName: 'Тестовый методист',
  role: 'ADMIN',
};

// ==========================================
// Тестирование административной панели
// ==========================================

describe('AdminDashboard', () => {
  const onSignOut = vi.fn(
    () => Promise.resolve(),
  );

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderDashboard(
    isSigningOut = false,
    error: string | null = null,
  ) {
    return render(
      <AdminDashboard
        user={user}
        isSigningOut={isSigningOut}
        error={error}
        onSignOut={onSignOut}
      />,
    );
  }

  function getNavigation() {
    return screen.getByRole('navigation', {
      name: 'Разделы административной панели',
    });
  }

  function getCatalogNavigation() {
    return screen.getByRole('navigation', {
      name: 'Административные справочники',
    });
  }

  function openCatalogs() {
    fireEvent.click(
      within(getNavigation()).getByRole(
        'button',
        { name: 'Справочники' },
      ),
    );
  }

  // ========================================
  // Основная административная панель
  // ========================================

  it('FE-171: отображает сведения о методисте и главную страницу', () => {
    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: 'Панель управления',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(user.fullName),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        `Логин: ${user.username}`,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Администратор'),
    ).toBeInTheDocument();

    expect(
      within(getNavigation()).getByRole(
        'button',
        { name: 'Главная' },
      ),
    ).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('FE-172: содержит все пять пунктов административного меню', () => {
    renderDashboard();

    const navigation = getNavigation();

    expect(
      within(navigation).getAllByRole(
        'button',
      ),
    ).toHaveLength(5);

    for (const section of [
      'Главная',
      'Расписание',
      'Учебные периоды',
      'Справочники',
      'Архив',
    ]) {
      expect(
        within(navigation).getByRole(
          'button',
          { name: section },
        ),
      ).toBeInTheDocument();
    }
  });

  it('FE-173: переключает разделы и обозначает активный пункт меню', () => {
    renderDashboard();

    const navigation = getNavigation();

    for (const section of [
      'Расписание',
      'Учебные периоды',
      'Справочники',
      'Архив',
    ]) {
      const button =
        within(navigation).getByRole(
          'button',
          { name: section },
        );

      fireEvent.click(button);

      expect(
        screen.getByRole('heading', {
          name: section,
          level: 1,
        }),
      ).toBeInTheDocument();

      expect(button).toHaveAttribute(
        'aria-current',
        'true',
      );

      if (section === 'Справочники') {
        expect(
          screen.getByRole('region', {
            name: 'Управление аудиториями',
          }),
        ).toBeInTheDocument();

        expect(
          screen.queryByRole('heading', {
            name: 'Раздел находится в разработке',
          }),
        ).not.toBeInTheDocument();
      } else if (section === 'Расписание') {
        expect(screen.getByRole('region', { name: 'Редактор расписания' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Раздел находится в разработке' })).not.toBeInTheDocument();
      } else if (section === 'Учебные периоды') {
        expect(screen.getByRole('region', { name: 'Управление учебными периодами' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Раздел находится в разработке' })).not.toBeInTheDocument();
      } else {
        expect(screen.getByRole('region', { name: 'Архив расписаний' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Раздел находится в разработке' })).not.toBeInTheDocument();

        expect(
          screen.queryByRole('region', {
            name: 'Управление аудиториями',
          }),
        ).not.toBeInTheDocument();
      }
    }
  });

  it('FE-174: открывает справочник через карточку и возвращает на главную', () => {
    renderDashboard();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Перейти в раздел «Справочники»',
      }),
    );

    expect(
      screen.getByRole('heading', {
        name: 'Справочники',
        level: 1,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'Аудитории',
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Вернуться на главную',
      }),
    );

    expect(
      screen.getByRole('heading', {
        name: 'Панель управления',
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Управление аудиториями',
      }),
    ).not.toBeInTheDocument();
  });

  it('FE-175: поддерживает выход и переход к публичному расписанию', () => {
    renderDashboard();

    expect(
      screen.getByRole('link', {
        name: /Публичное расписание/,
      }),
    ).toHaveAttribute('href', '/');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Выйти из системы',
      }),
    );

    expect(onSignOut)
      .toHaveBeenCalledTimes(1);
  });

  it('FE-176: обрабатывает состояние выхода и сообщение об ошибке', () => {
    renderDashboard(
      true,
      'Не удалось завершить сеанс.',
    );

    expect(
      screen.getByRole('button', {
        name: 'Завершение сеанса...',
      }),
    ).toBeDisabled();

    const navigation = getNavigation();

    for (const button of within(
      navigation,
    ).getAllByRole('button')) {
      expect(button).toBeDisabled();
    }

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Не удалось завершить сеанс.',
    );

    expect(onSignOut)
      .not.toHaveBeenCalled();
  });

  // ========================================
  // Навигация между справочниками
  // ========================================

  it('FE-294: отображает навигацию справочников и открывает аудитории по умолчанию', () => {
    renderDashboard();

    openCatalogs();

    const navigation =
      getCatalogNavigation();

    const classroomsButton =
      within(navigation).getByRole(
        'button',
        { name: 'Аудитории' },
      );

    const disciplinesButton =
      within(navigation).getByRole(
        'button',
        { name: 'Дисциплины' },
      );

    expect(classroomsButton)
      .toBeInTheDocument();

    expect(disciplinesButton)
      .toBeInTheDocument();

    expect(classroomsButton)
      .toHaveAttribute(
        'aria-pressed',
        'true',
      );

    expect(disciplinesButton)
      .toHaveAttribute(
        'aria-pressed',
        'false',
      );

    expect(
      screen.getByRole('region', {
        name: 'Управление аудиториями',
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Управление дисциплинами',
      }),
    ).not.toBeInTheDocument();
  });

  it('FE-295: переключается со справочника аудиторий на дисциплины', () => {
    renderDashboard();

    openCatalogs();

    const navigation =
      getCatalogNavigation();

    const disciplinesButton =
      within(navigation).getByRole(
        'button',
        { name: 'Дисциплины' },
      );

    const classroomsButton =
      within(navigation).getByRole(
        'button',
        { name: 'Аудитории' },
      );

    fireEvent.click(disciplinesButton);

    expect(
      screen.getByRole('region', {
        name: 'Управление дисциплинами',
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Управление аудиториями',
      }),
    ).not.toBeInTheDocument();

    expect(disciplinesButton)
      .toHaveAttribute(
        'aria-pressed',
        'true',
      );

    expect(classroomsButton)
      .toHaveAttribute(
        'aria-pressed',
        'false',
      );
  });

  it('FE-296: позволяет вернуться из дисциплин в справочник аудиторий', () => {
    renderDashboard();

    openCatalogs();

    const navigation =
      getCatalogNavigation();

    const disciplinesButton =
      within(navigation).getByRole(
        'button',
        { name: 'Дисциплины' },
      );

    const classroomsButton =
      within(navigation).getByRole(
        'button',
        { name: 'Аудитории' },
      );

    fireEvent.click(disciplinesButton);
    fireEvent.click(classroomsButton);

    expect(
      screen.getByRole('region', {
        name: 'Управление аудиториями',
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Управление дисциплинами',
      }),
    ).not.toBeInTheDocument();

    expect(classroomsButton)
      .toHaveAttribute(
        'aria-pressed',
        'true',
      );

    expect(disciplinesButton)
      .toHaveAttribute(
        'aria-pressed',
        'false',
      );
  });

  it('FE-297: сохраняет выбранный справочник при возвращении в раздел справочников', () => {
    renderDashboard();

    openCatalogs();

    fireEvent.click(
      within(
        getCatalogNavigation(),
      ).getByRole(
        'button',
        { name: 'Дисциплины' },
      ),
    );

    fireEvent.click(
      within(getNavigation()).getByRole(
        'button',
        { name: 'Главная' },
      ),
    );

    expect(
      screen.queryByRole('navigation', {
        name: 'Административные справочники',
      }),
    ).not.toBeInTheDocument();

    openCatalogs();

    expect(
      screen.getByRole('region', {
        name: 'Управление дисциплинами',
      }),
    ).toBeInTheDocument();

    expect(
      within(
        getCatalogNavigation(),
      ).getByRole(
        'button',
        { name: 'Дисциплины' },
      ),
    ).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
    // ========================================
  // Навигация справочника преподавателей
  // ========================================

  it('FE-362: отображает все шесть административных справочников', () => {
    renderDashboard();

    openCatalogs();

    const navigation =
      getCatalogNavigation();

    expect(
      within(navigation)
        .getAllByRole('button'),
    ).toHaveLength(6);

    for (const catalog of [
      'Аудитории',
      'Дисциплины',
      'Преподаватели',
      'Образовательные программы',
      'Учебные группы и подгруппы',
      'Группы по учебным годам',
    ]) {
      expect(
        within(navigation).getByRole(
          'button',
          { name: catalog },
        ),
      ).toBeInTheDocument();
    }

    expect(
      within(navigation).getByRole(
        'button',
        { name: 'Аудитории' },
      ),
    ).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(
      within(navigation).getByRole(
        'button',
        { name: 'Преподаватели' },
      ),
    ).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('FE-363: открывает справочник преподавателей', () => {
    renderDashboard();

    openCatalogs();

    const navigation =
      getCatalogNavigation();

    const teachersButton =
      within(navigation).getByRole(
        'button',
        { name: 'Преподаватели' },
      );

    fireEvent.click(teachersButton);

    expect(
      screen.getByRole('region', {
        name: 'Управление преподавателями',
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Управление аудиториями',
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Управление дисциплинами',
      }),
    ).not.toBeInTheDocument();

    expect(teachersButton)
      .toHaveAttribute(
        'aria-pressed',
        'true',
      );

    expect(
      within(navigation).getByRole(
        'button',
        { name: 'Аудитории' },
      ),
    ).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('FE-364: переключается между всеми тремя справочниками', () => {
    renderDashboard();

    openCatalogs();

    const navigation =
      getCatalogNavigation();

    const catalogs = [
      {
        title: 'Аудитории',
        region: 'Управление аудиториями',
      },
      {
        title: 'Дисциплины',
        region: 'Управление дисциплинами',
      },
      {
        title: 'Преподаватели',
        region: 'Управление преподавателями',
      },
    ];

    for (const selected of [
      catalogs[1],
      catalogs[2],
      catalogs[0],
    ]) {
      fireEvent.click(
        within(navigation).getByRole(
          'button',
          { name: selected.title },
        ),
      );

      for (const catalog of catalogs) {
        const button =
          within(navigation).getByRole(
            'button',
            { name: catalog.title },
          );

        if (catalog.title === selected.title) {
          expect(button)
            .toHaveAttribute(
              'aria-pressed',
              'true',
            );

          expect(
            screen.getByRole('region', {
              name: catalog.region,
            }),
          ).toBeInTheDocument();
        } else {
          expect(button)
            .toHaveAttribute(
              'aria-pressed',
              'false',
            );

          expect(
            screen.queryByRole('region', {
              name: catalog.region,
            }),
          ).not.toBeInTheDocument();
        }
      }
    }
  });

  it('FE-365: сохраняет выбранный справочник преподавателей при возвращении в раздел', () => {
    renderDashboard();

    openCatalogs();

    fireEvent.click(
      within(
        getCatalogNavigation(),
      ).getByRole(
        'button',
        { name: 'Преподаватели' },
      ),
    );

    fireEvent.click(
      within(getNavigation()).getByRole(
        'button',
        { name: 'Главная' },
      ),
    );

    expect(
      screen.queryByRole('region', {
        name: 'Управление преподавателями',
      }),
    ).not.toBeInTheDocument();

    openCatalogs();

    expect(
      screen.getByRole('region', {
        name: 'Управление преподавателями',
      }),
    ).toBeInTheDocument();

    expect(
      within(
        getCatalogNavigation(),
      ).getByRole(
        'button',
        { name: 'Преподаватели' },
      ),
    ).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('FE-366: блокирует переключение справочников при завершении сеанса', () => {
    const { rerender } = renderDashboard();

    openCatalogs();

    fireEvent.click(
      within(
        getCatalogNavigation(),
      ).getByRole(
        'button',
        { name: 'Преподаватели' },
      ),
    );

    rerender(
      <AdminDashboard
        user={user}
        isSigningOut={true}
        error={null}
        onSignOut={onSignOut}
      />,
    );

    const navigation =
      getCatalogNavigation();

    for (const button of within(
      navigation,
    ).getAllByRole('button')) {
      expect(button).toBeDisabled();
    }

    fireEvent.click(
      within(navigation).getByRole(
        'button',
        { name: 'Аудитории' },
      ),
    );

    expect(
      screen.getByRole('region', {
        name: 'Управление преподавателями',
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Управление аудиториями',
      }),
    ).not.toBeInTheDocument();
  });

  // ========================================
  // Навигация справочника образовательных программ
  // ========================================

  it('FE-426: открывает справочник образовательных программ', () => {
    renderDashboard();
    openCatalogs();

    const navigation = getCatalogNavigation();
    const programsButton = within(navigation).getByRole('button', {
      name: 'Образовательные программы',
    });

    expect(programsButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('region', {
      name: 'Управление образовательными программами',
    })).not.toBeInTheDocument();

    fireEvent.click(programsButton);

    expect(screen.getByRole('region', {
      name: 'Управление образовательными программами',
    })).toBeInTheDocument();
    expect(screen.queryByRole('region', {
      name: 'Управление аудиториями',
    })).not.toBeInTheDocument();
    expect(programsButton).toHaveAttribute('aria-pressed', 'true');
    expect(within(navigation).getByRole('button', {
      name: 'Аудитории',
    })).toHaveAttribute('aria-pressed', 'false');
  });

  it('FE-427: переключается между четырьмя справочниками', () => {
    renderDashboard();
    openCatalogs();

    const navigation = getCatalogNavigation();
    const catalogs = [
      { title: 'Аудитории', region: 'Управление аудиториями' },
      { title: 'Дисциплины', region: 'Управление дисциплинами' },
      { title: 'Преподаватели', region: 'Управление преподавателями' },
      { title: 'Образовательные программы', region: 'Управление образовательными программами' },
    ];

    for (const selected of [catalogs[3], catalogs[1], catalogs[2], catalogs[0]]) {
      fireEvent.click(within(navigation).getByRole('button', {
        name: selected.title,
      }));

      for (const catalog of catalogs) {
        const button = within(navigation).getByRole('button', {
          name: catalog.title,
        });
        const region = screen.queryByRole('region', { name: catalog.region });
        const isSelected = catalog.title === selected.title;

        expect(button).toHaveAttribute('aria-pressed', String(isSelected));
        if (isSelected) {
          expect(region).toBeInTheDocument();
        } else {
          expect(region).not.toBeInTheDocument();
        }
      }
    }
  });

  it('FE-428: сохраняет выбранный справочник программ после возврата на главную', () => {
    renderDashboard();
    openCatalogs();

    fireEvent.click(within(getCatalogNavigation()).getByRole('button', {
      name: 'Образовательные программы',
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Вернуться на главную' }));

    expect(screen.getByRole('heading', {
      name: 'Панель управления', level: 1,
    })).toBeInTheDocument();
    expect(screen.queryByRole('region', {
      name: 'Управление образовательными программами',
    })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {
      name: 'Перейти в раздел «Справочники»',
    }));

    expect(screen.getByRole('region', {
      name: 'Управление образовательными программами',
    })).toBeInTheDocument();
    expect(within(getCatalogNavigation()).getByRole('button', {
      name: 'Образовательные программы',
    })).toHaveAttribute('aria-pressed', 'true');
  });

  it('FE-429: блокирует переход к образовательным программам при завершении сеанса', () => {
    const { rerender } = renderDashboard();
    openCatalogs();

    rerender(<AdminDashboard user={user} isSigningOut={true} error={null} onSignOut={onSignOut} />);

    const programsButton = within(getCatalogNavigation()).getByRole('button', {
      name: 'Образовательные программы',
    });
    expect(programsButton).toBeDisabled();
    fireEvent.click(programsButton);

    expect(screen.getByRole('region', {
      name: 'Управление аудиториями',
    })).toBeInTheDocument();
    expect(screen.queryByRole('region', {
      name: 'Управление образовательными программами',
    })).not.toBeInTheDocument();
  });

  it('FE-430: сохраняет открытый справочник программ при завершении сеанса', () => {
    const { rerender } = renderDashboard();
    openCatalogs();

    fireEvent.click(within(getCatalogNavigation()).getByRole('button', {
      name: 'Образовательные программы',
    }));

    rerender(<AdminDashboard user={user} isSigningOut={true} error={null} onSignOut={onSignOut} />);

    const navigation = getCatalogNavigation();
    for (const button of within(navigation).getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
    const back = screen.getByRole('button', { name: 'Вернуться на главную' });
    expect(back).toBeDisabled();
    fireEvent.click(back);
    fireEvent.click(within(navigation).getByRole('button', { name: 'Преподаватели' }));

    expect(screen.getByRole('region', {
      name: 'Управление образовательными программами',
    })).toBeInTheDocument();
    expect(screen.queryByRole('region', {
      name: 'Управление преподавателями',
    })).not.toBeInTheDocument();
    expect(within(navigation).getByRole('button', {
      name: 'Образовательные программы',
    })).toHaveAttribute('aria-pressed', 'true');
  });

  // Навигация справочника учебных групп и подгрупп

  it('FE-473: открывает справочник учебных групп и подгрупп', () => {
    renderDashboard(); openCatalogs();
    const button = within(getCatalogNavigation()).getByRole('button', { name: 'Учебные группы и подгруппы' });
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', { name: 'Управление учебными группами и подгруппами' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Управление аудиториями' })).not.toBeInTheDocument();
  });

  it('FE-474: переключается с групп на образовательные программы', () => {
    renderDashboard(); openCatalogs();
    const nav = within(getCatalogNavigation());
    fireEvent.click(nav.getByRole('button', { name: 'Учебные группы и подгруппы' }));
    fireEvent.click(nav.getByRole('button', { name: 'Образовательные программы' }));
    expect(screen.getByRole('region', { name: 'Управление образовательными программами' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Управление учебными группами и подгруппами' })).not.toBeInTheDocument();
  });

  it('FE-475: сохраняет выбор справочника групп при возвращении', () => {
    renderDashboard(); openCatalogs();
    fireEvent.click(within(getCatalogNavigation()).getByRole('button', { name: 'Учебные группы и подгруппы' }));
    fireEvent.click(within(getNavigation()).getByRole('button', { name: 'Главная' }));
    openCatalogs();
    expect(screen.getByRole('region', { name: 'Управление учебными группами и подгруппами' })).toBeInTheDocument();
  });

  it('FE-476: блокирует переход к группам при завершении сеанса', () => {
    const { rerender } = renderDashboard(); openCatalogs();
    rerender(<AdminDashboard user={user} isSigningOut={true} error={null} onSignOut={onSignOut} />);
    const button = within(getCatalogNavigation()).getByRole('button', { name: 'Учебные группы и подгруппы' });
    expect(button).toBeDisabled(); fireEvent.click(button);
    expect(screen.queryByRole('region', { name: 'Управление учебными группами и подгруппами' })).not.toBeInTheDocument();
  });


  it('FE-521: открывает учебные периоды из бокового меню', () => {
    renderDashboard(); fireEvent.click(within(getNavigation()).getByRole('button', { name: 'Учебные периоды' })); expect(screen.getByRole('region', { name: 'Управление учебными периодами' })).toBeInTheDocument(); expect(screen.queryByRole('heading', { name: 'Раздел находится в разработке' })).not.toBeInTheDocument();
  });

  it('FE-522: открывает учебные периоды через карточку и возвращается на главную', () => {
    renderDashboard(); fireEvent.click(screen.getByRole('button', { name: 'Перейти в раздел «Учебные периоды»' })); expect(screen.getByRole('region', { name: 'Управление учебными периодами' })).toBeInTheDocument(); fireEvent.click(screen.getByRole('button', { name: 'Вернуться на главную' })); expect(screen.getByRole('heading', { name: 'Панель управления', level: 1 })).toBeInTheDocument(); expect(screen.queryByRole('region', { name: 'Управление учебными периодами' })).not.toBeInTheDocument();
  });

  it('FE-523: переключается между учебными периодами и справочниками', () => {
    renderDashboard(); fireEvent.click(within(getNavigation()).getByRole('button', { name: 'Учебные периоды' })); openCatalogs(); expect(screen.getByRole('region', { name: 'Управление аудиториями' })).toBeInTheDocument(); expect(screen.queryByRole('region', { name: 'Управление учебными периодами' })).not.toBeInTheDocument();
  });

  it('FE-524: блокирует переход в учебные периоды при завершении сеанса', () => {
    renderDashboard(true); const button = within(getNavigation()).getByRole('button', { name: 'Учебные периоды' }); expect(button).toBeDisabled(); fireEvent.click(button); expect(screen.queryByRole('region', { name: 'Управление учебными периодами' })).not.toBeInTheDocument();
  });


  it('FE-550: открывает справочник групп по учебным годам', () => {
    renderDashboard(); openCatalogs();
    const button = within(getCatalogNavigation()).getByRole('button', { name: 'Группы по учебным годам' });
    fireEvent.click(button); expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', { name: 'Управление группами по учебным годам' })).toBeInTheDocument();
  });

  it('FE-551: сохраняет выбранный справочник при возвращении на главную', () => {
    renderDashboard(); openCatalogs();
    fireEvent.click(within(getCatalogNavigation()).getByRole('button', { name: 'Группы по учебным годам' }));
    fireEvent.click(within(getNavigation()).getByRole('button', { name: 'Главная' })); openCatalogs();
    expect(screen.getByRole('region', { name: 'Управление группами по учебным годам' })).toBeInTheDocument();
    fireEvent.click(within(getCatalogNavigation()).getByRole('button', { name: 'Учебные группы и подгруппы' }));
    expect(screen.queryByRole('region', { name: 'Управление группами по учебным годам' })).not.toBeInTheDocument();
  });

  it('FE-552: блокирует переход к группам по учебным годам при завершении сеанса', () => {
    const { rerender } = renderDashboard(); openCatalogs();
    rerender(<AdminDashboard user={user} isSigningOut={true} error={null} onSignOut={onSignOut} />);
    const button = within(getCatalogNavigation()).getByRole('button', { name: 'Группы по учебным годам' });
    expect(button).toBeDisabled(); fireEvent.click(button);
    expect(screen.queryByRole('region', { name: 'Управление группами по учебным годам' })).not.toBeInTheDocument();
  });

  it('FE-575: открывает редактор из бокового меню', () => { renderDashboard(); fireEvent.click(within(getNavigation()).getByRole('button', { name: 'Расписание' })); expect(screen.getByRole('region', { name: 'Редактор расписания' })).toBeInTheDocument(); expect(screen.queryByRole('heading', { name: 'Раздел находится в разработке' })).not.toBeInTheDocument(); });

  it('FE-576: открывает редактор через карточку и возвращается на главную', () => { renderDashboard(); fireEvent.click(screen.getByRole('button', { name: 'Перейти в раздел «Расписание»' })); expect(screen.getByRole('region', { name: 'Редактор расписания' })).toBeInTheDocument(); fireEvent.click(screen.getByRole('button', { name: 'Вернуться на главную' })); expect(screen.getByRole('heading', { name: 'Панель управления', level: 1 })).toBeInTheDocument(); });

  it('FE-577: блокирует переход в редактор при выходе', () => { renderDashboard(true); const button = within(getNavigation()).getByRole('button', { name: 'Расписание' }); expect(button).toBeDisabled(); fireEvent.click(button); expect(screen.queryByRole('region', { name: 'Редактор расписания' })).not.toBeInTheDocument(); });
  it('FE-674: открывает архив через меню и переключается в редактор', () => {
    renderDashboard(); fireEvent.click(within(getNavigation()).getByRole('button', { name: 'Архив' }));
    expect(screen.getByRole('region', { name: 'Архив расписаний' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Редактор расписания' })).not.toBeInTheDocument();
    fireEvent.click(within(getNavigation()).getByRole('button', { name: 'Расписание' }));
    expect(screen.getByRole('region', { name: 'Редактор расписания' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Архив расписаний' })).not.toBeInTheDocument();
  });
  it('FE-682: не закрывает редактор при незавершённой операции', () => {
    renderDashboard(); fireEvent.click(within(getNavigation()).getByRole('button', { name: 'Расписание' }));
    fireEvent.click(screen.getByRole('button', { name: 'Тест: блокировка перехода' }));
    expect(within(getNavigation()).getByRole('button', { name: 'Архив' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Вернуться на главную' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Выйти из системы' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Тест: снять блокировку' }));
    expect(within(getNavigation()).getByRole('button', { name: 'Архив' })).toBeEnabled();
  });
});
