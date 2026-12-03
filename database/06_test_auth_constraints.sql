-- ==================================================
-- EDS Schedule
-- Тестирование ограничений авторизации
-- PostgreSQL: eds_schedule_test
-- Схема: schedule
-- Тесты: DB-31 — DB-43
--
-- Все тестовые записи автоматически откатываются.
-- ==================================================

DO $$
DECLARE
    v_session_user_id INTEGER;
    v_creator_id INTEGER;
    v_publisher_id INTEGER;

    v_week_id INTEGER;
    v_draft_id INTEGER;
    v_published_id INTEGER;
    v_session_id INTEGER;

    v_token_hash TEXT;
    v_suffix TEXT;

    v_test RECORD;
    v_state TEXT;
    v_constraint TEXT;

    v_passed INTEGER := 0;

BEGIN

    -- ==========================================
    -- 1. Проверка тестового окружения
    -- ==========================================

    IF current_database() <> 'eds_schedule_test' THEN
        RAISE EXCEPTION
            'Тесты разрешены только в базе eds_schedule_test';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM schedule.users
        WHERE id = -1
    ) THEN
        RAISE EXCEPTION
            'Невозможно использовать -1 как отсутствующий ID';
    END IF;

    RAISE NOTICE '==========================================';
    RAISE NOTICE 'Начало тестирования DB-31 — DB-43';
    RAISE NOTICE 'База данных: %', current_database();
    RAISE NOTICE '==========================================';

    -- ==========================================
    -- 2. Подготовка тестовых данных
    -- ==========================================

    BEGIN

        v_suffix := gen_random_uuid()::TEXT;

        v_token_hash := encode(
            sha256(
                convert_to(v_suffix, 'UTF8')
            ),
            'hex'
        );

        SELECT aw.id
        INTO v_week_id
        FROM schedule.academic_weeks aw
        WHERE NOT EXISTS (
            SELECT 1
            FROM schedule.schedules s
            WHERE s.academic_week_id = aw.id
        )
        ORDER BY aw.start_date, aw.id
        LIMIT 1;

        IF v_week_id IS NULL THEN
            RAISE EXCEPTION
                'Не найдена свободная учебная неделя';
        END IF;

        -- Пользователь с сеансом

        INSERT INTO schedule.users (
            username,
            password_hash,
            full_name
        )
        VALUES (
            'TEST-SESSION-' || v_suffix,
            'test-placeholder',
            'Тестовый пользователь'
        )
        RETURNING id INTO v_session_user_id;

        -- Создатель расписания

        INSERT INTO schedule.users (
            username,
            password_hash,
            full_name
        )
        VALUES (
            'TEST-CREATOR-' || v_suffix,
            'test-placeholder',
            'Тестовый создатель расписания'
        )
        RETURNING id INTO v_creator_id;

        -- Автор публикации

        INSERT INTO schedule.users (
            username,
            password_hash,
            full_name
        )
        VALUES (
            'TEST-PUBLISHER-' || v_suffix,
            'test-placeholder',
            'Тестовый автор публикации'
        )
        RETURNING id INTO v_publisher_id;

        -- ==========================================
        -- DB-31. Корректные записи
        -- ==========================================

        INSERT INTO schedule.sessions (
            user_id,
            token_hash,
            created_at,
            expires_at
        )
        VALUES (
            v_session_user_id,
            v_token_hash,
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP + INTERVAL '8 hours'
        )
        RETURNING id INTO v_session_id;

        INSERT INTO schedule.schedules (
            academic_week_id,
            version,
            status,
            created_by
        )
        VALUES (
            v_week_id,
            1,
            'DRAFT',
            v_creator_id
        )
        RETURNING id INTO v_draft_id;

        INSERT INTO schedule.schedules (
            academic_week_id,
            version,
            status,
            created_by,
            published_by,
            published_at
        )
        VALUES (
            v_week_id,
            2,
            'PUBLISHED',
            v_creator_id,
            v_publisher_id,
            CURRENT_TIMESTAMP
        )
        RETURNING id INTO v_published_id;

        UPDATE schedule.sessions
        SET revoked_at =
            CURRENT_TIMESTAMP + INTERVAL '1 minute'
        WHERE id = v_session_id;

        UPDATE schedule.sessions
        SET revoked_at = NULL
        WHERE id = v_session_id;

        v_passed := v_passed + 1;

        RAISE NOTICE
            'DB-31: PASS — корректные записи созданы';

        -- ==========================================
        -- 3. Проверка ограничений
        -- DB-32 — DB-43
        -- ==========================================

        FOR v_test IN
            SELECT *
            FROM (VALUES

                -- DB-32. Уникальность хеша токена

                (
                    'DB-32',
                    'Повторяющийся хеш токена',
                    format(
                        'INSERT INTO schedule.sessions
                        (user_id, token_hash, expires_at)
                        VALUES
                        (%s, %L, CURRENT_TIMESTAMP
                        + INTERVAL ''8 hours'')',
                        v_session_user_id,
                        v_token_hash
                    ),
                    '23505',
                    'sessions_token_hash_key'
                ),

                -- DB-33. Несуществующий пользователь

                (
                    'DB-33',
                    'Сеанс несуществующего пользователя',
                    format(
                        'INSERT INTO schedule.sessions
                        (user_id, token_hash, expires_at)
                        VALUES
                        (-1, %L, CURRENT_TIMESTAMP
                        + INTERVAL ''8 hours'')',
                        repeat('b', 64)
                    ),
                    '23503',
                    'sessions_user_id_fkey'
                ),

                -- DB-34. Одинаковое время начала и конца

                (
                    'DB-34',
                    'Окончание в момент создания',
                    format(
                        'UPDATE schedule.sessions
                        SET expires_at = created_at
                        WHERE id = %s',
                        v_session_id
                    ),
                    '23514',
                    'chk_sessions_expiration'
                ),

                -- DB-35. Окончание раньше создания

                (
                    'DB-35',
                    'Окончание раньше создания',
                    format(
                        'UPDATE schedule.sessions
                        SET expires_at =
                        created_at - INTERVAL ''1 hour''
                        WHERE id = %s',
                        v_session_id
                    ),
                    '23514',
                    'chk_sessions_expiration'
                ),

                -- DB-36. Некорректное время отзыва

                (
                    'DB-36',
                    'Отзыв раньше создания',
                    format(
                        'UPDATE schedule.sessions
                        SET revoked_at =
                        created_at - INTERVAL ''1 hour''
                        WHERE id = %s',
                        v_session_id
                    ),
                    '23514',
                    'chk_sessions_revocation'
                ),

                -- DB-37. Некорректный хеш

                (
                    'DB-37',
                    'Некорректный формат хеша',
                    format(
                        'UPDATE schedule.sessions
                        SET token_hash = %L
                        WHERE id = %s',
                        repeat('z', 64),
                        v_session_id
                    ),
                    '23514',
                    'chk_sessions_token_hash'
                ),

                -- DB-38. Несуществующий создатель

                (
                    'DB-38',
                    'Несуществующий создатель расписания',
                    format(
                        'UPDATE schedule.schedules
                        SET created_by = -1
                        WHERE id = %s',
                        v_draft_id
                    ),
                    '23503',
                    'schedules_created_by_fkey'
                ),

                -- DB-39. Несуществующий автор публикации

                (
                    'DB-39',
                    'Несуществующий автор публикации',
                    format(
                        'UPDATE schedule.schedules
                        SET published_by = -1
                        WHERE id = %s',
                        v_published_id
                    ),
                    '23503',
                    'schedules_published_by_fkey'
                ),

                -- DB-40. Автор публикации у черновика

                (
                    'DB-40',
                    'Автор публикации у черновика',
                    format(
                        'UPDATE schedule.schedules
                        SET published_by = %s
                        WHERE id = %s',
                        v_publisher_id,
                        v_draft_id
                    ),
                    '23514',
                    'chk_schedules_published_by'
                ),

                -- DB-41. Удаление пользователя с сеансом

                (
                    'DB-41',
                    'Удаление пользователя с сеансом',
                    format(
                        'DELETE FROM schedule.users
                        WHERE id = %s',
                        v_session_user_id
                    ),
                    'RESTRICT',
                    'sessions_user_id_fkey'
                ),

                -- DB-42. Удаление создателя расписания

                (
                    'DB-42',
                    'Удаление создателя расписания',
                    format(
                        'DELETE FROM schedule.users
                        WHERE id = %s',
                        v_creator_id
                    ),
                    'RESTRICT',
                    'schedules_created_by_fkey'
                ),

                -- DB-43. Удаление автора публикации

                (
                    'DB-43',
                    'Удаление автора публикации',
                    format(
                        'DELETE FROM schedule.users
                        WHERE id = %s',
                        v_publisher_id
                    ),
                    'RESTRICT',
                    'schedules_published_by_fkey'
                )

            ) AS tests (
                test_code,
                description,
                sql_command,
                expected_state,
                expected_constraint
            )
        LOOP

            BEGIN

                EXECUTE v_test.sql_command;

                RAISE EXCEPTION
                    '%: FAIL — операция не была отклонена',
                    v_test.test_code;

            EXCEPTION
                WHEN OTHERS THEN

                    GET STACKED DIAGNOSTICS
                        v_state = RETURNED_SQLSTATE,
                        v_constraint = CONSTRAINT_NAME;

                    IF (
                        v_state = v_test.expected_state
                        OR (
                            v_test.expected_state = 'RESTRICT'
                            AND v_state IN ('23001', '23503')
                        )
                    )
                    AND v_constraint =
                        v_test.expected_constraint
                    THEN

                        v_passed := v_passed + 1;

                        RAISE NOTICE
                            '%: PASS — % (SQLSTATE: %)',
                            v_test.test_code,
                            v_test.description,
                            v_state;

                    ELSE

                        RAISE EXCEPTION
                            '%: FAIL — SQLSTATE: %, ограничение: %',
                            v_test.test_code,
                            v_state,
                            v_constraint;

                    END IF;

            END;

        END LOOP;

        -- ==========================================
        -- 4. Проверка общего результата
        -- ==========================================

        IF v_passed <> 13 THEN
            RAISE EXCEPTION
                'Пройдено только % из 13 тестов',
                v_passed;
        END IF;

        -- Намеренное исключение для автоматического
        -- отката всех созданных тестовых записей.

        RAISE EXCEPTION
            USING ERRCODE = 'PZ001',
                  MESSAGE = 'Откат тестовых данных';

    EXCEPTION

        WHEN SQLSTATE 'PZ001' THEN

            RAISE NOTICE
                'Все созданные тестовые записи отменены';

    END;

    -- ==========================================
    -- 5. Итоговый отчёт
    -- ==========================================

    RAISE NOTICE '==========================================';
    RAISE NOTICE 'ТЕСТИРОВАНИЕ ЗАВЕРШЕНО';
    RAISE NOTICE 'Всего тестов: 13';
    RAISE NOTICE 'Успешно пройдено: %', v_passed;
    RAISE NOTICE 'Не пройдено: %', 13 - v_passed;
    RAISE NOTICE 'Тестовые записи не сохранены';
    RAISE NOTICE '==========================================';

END;
$$;
