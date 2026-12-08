# Decisions

Why this project is built the way it is, in the owner's own words.


## Money type

Chosen: `amount` is `Float` / `DOUBLE PRECISION`.

Суммы храню и отдаю как обычный number: в Postgres это `DOUBLE PRECISION`, в GraphQL —
`Float`. У нас везде максимум два знака после запятой, и double их представляет
нормально, так что тащить Decimal или decimal.js смысла не вижу — они протекли бы в
каждый DTO и в каждый тест. При возврате округляю через `Math.round(x * 100) / 100`.
Если бы выбрала NUMERIC, в README суммы печатались бы строками вроде `"2500.10"` через
обёртку Decimal, а не числом `2500.1`.


## Primary keys and seed data

Chosen: `SERIAL` ids; a migration realigns the sequences after the explicit-id seed (prisma/migrations/20261208150000_fix_id_sequences)

Сид вставляет строки с явными id (у транзакций это 1–70), а SERIAL-последовательность
при явной вставке не сдвигается. Поэтому первый же INSERT через автоинкремент получил
id 1 и словил unique violation по `transactions_pkey` — так и вышло с первым deposit.
Починила отдельной миграцией, которая setval-ом поднимает последовательности до
`MAX(id)` по каждой таблице.


## Balance and available

Chosen: `balance` = net of COMPLETED rows; `available` = `balance` minus HELD outgoing rows that have no COMPLETED/FAILED child (src/wallet/balance.ts)

`balance` считаю только по COMPLETED: входящие плюс, исходящие минус. FAILED не
учитываю вообще. HELD на balance не влияет, но открытые холды — то есть HELD-списания,
у которых ещё нет дочерней строки со статусом COMPLETED или FAILED — вычитаю из
`available`. Пример со счёта 101: холд на 45.67 (id 4) уже закрыт дочерней
COMPLETED-строкой (id 5), поэтому available он не трогает, а холд на 300 (id 22) висит
без дочерней записи и поэтому ужимает available.


## Monthly stats

Chosen: months cut by UTC (toISOString); income/expense count external COMPLETED transfers only, own-account transfers excluded; count = COMPLETED txns (src/wallet/stats.ts)

Месяцы режу по UTC через `toISOString().slice(0, 7)` — строка `YYYY-MM` не зависит от
часового пояса сервера. Доходом считаю входящие COMPLETED от чужих счетов или извне
(NULL), расходом — исходящие COMPLETED наружу; переводы между собственными счетами
исключаю из обоих. `count` — число COMPLETED-транзакций за месяц, и сюда попадают в том
числе свои переводы. Возвраты и чарджбеки — это обычные транзакции, ничего специального
с ними не делаю. Счета в разных валютах просто складываю в общей статистике, без
конвертации.


## Mutations and concurrency

Chosen: per-account promise chain in AccountLockService + BalanceCacheService (30s TTL), balance checked before insert (src/wallet/account-lock.service.ts, balance-cache.service.ts, wallet.service.ts)

От `SELECT ... FOR UPDATE` и SERIALIZABLE отказалась — в других наших сервисах это давало
дедлоки и шторм ретраев под нагрузкой переводов. Вместо этого сериализую мутации по
счёту в рамках процесса: в AccountLockService держу `Map<accountId, Promise>` и на каждый
счёт цепочку промисов. Баланс проверяю в сервисе перед вставкой строки. С несколькими
репликами это безопасно, потому что nginx держит клиента на одной реплике. Плюс
BalanceCacheService (Map с TTL 30 секунд) кэширует balance/available, а мутация
инвалидирует запись задетого счёта.


## Nested data in GraphQL

Chosen: getUser loads user + accounts + transactions in one findFirst include; balance/available/monthlyStats computed in TypeScript (src/wallet/user.service.ts)

Загружаю весь агрегат одним вызовом `findFirst` с include: пользователь, счета и для
каждого счёта входящие/исходящие транзакции. balance/available/monthlyStats считаю в
TypeScript из уже загруженных строк. Никаких @ResolveField и DataLoader не заводила — это
лишний поход в базу на поле и второй код-путь, который надо тестить. Для README-запроса
(даже без транзакций) получается один поход в базу.


## Database initialization

Chosen: `npx prisma migrate deploy` runs in the container CMD (Dockerfile)

Миграции гоняются при старте контейнера: в CMD стоит `npx prisma migrate deploy && node dist/main`.
Если стартуют две реплики одновременно, Prisma на время deploy берёт advisory lock в
Postgres, так что миграции применяет кто-то один, а вторая просто дождётся. Если бы
захотела жёстко «ровно один раз», вынесла бы это в отдельный init-джоб, но пока не
понадобилось.


## Dockerfile

Chosen: node:alpine, single-stage, `npm ci` + `npm run build`, CMD runs migrate && node (Dockerfile)

В финальном образе лежит node:alpine, весь репозиторий, node_modules после `npm ci` и
собранный dist. Сборка одностадийная, так что dev-зависимости тоже попадают в образ — он
получается тяжеловатым, при желании можно переделать на multi-stage и оставить только
прод. Стартует быстро: `npm ci` отрабатывает на этапе сборки, а в рантайме это только
migrate deploy и запуск node.


## Template conventions

Chosen: single-app Nest monolith (src/app.module.ts); kept wallet/prisma/graphql (code-first) conventions, but money as Float instead of the integer numberScalarMode; did not adopt the monorepo/microservices/CQRS layout from the architecture skill

Оставила конвенции wallet (суммы, блокировки, кэш), prisma (миграции, сгенерированный
клиент в репозитории) и graphql (code-first), код и комментарии на английском. Отказалась
от монорепо с микросервисами и CQRS из architecture-скилла — для такого объёма это
лишняя машинерия. Деньги оставила Float, а не integer scalar mode, потому что суммы у нас
дробные.


## What I delegated

Chosen: key decisions made by owner; implementation delegated to the tool; verified with build/lint + API checks

Главные развилки решила сама — оставить монолит, считать balance только по COMPLETED,
открытые холды в available, месяцы по UTC. Непосредственно код (сервисы, резолверы,
миграцию с последовательностями) отдала инструменту. Проверяла так: прогнала build и lint,
потом дёргала API и сверялась с ручным подсчётом — для счёта 101 получилось 5723.68 /
5423.68, и это совпало с тем, что я насчитала вручную по строкам транзакций.
