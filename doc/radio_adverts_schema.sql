-- =====================================================================
-- RADIO ADVERTS MODULE  (PostgreSQL; easily adapted to MySQL)
-- Admin manages: stations -> categories -> time slots -> rates
-- =====================================================================

-- 1. RADIO STATIONS -----------------------------------------------------
CREATE TABLE radio_stations (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,           -- 'Cool FM'
    frequency       VARCHAR(20),                     -- '95.9'
    city            VARCHAR(100),                    -- 'Port Harcourt'
    reach_note      VARCHAR(255),                    -- 'PH, Ahoada, Degema, Yenagoa, Aba, Uyo, Owerri (~14m)'
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (name, frequency, city)
);

-- 2. AD CATEGORIES ------------------------------------------------------
-- pricing_mode tells the app how the category is priced:
--   'TIMED'  = price depends on time slot AND an option (spot, hype, sponsorship...)
--   'FLAT'   = one price, no time slot (news mention, outdoor broadcast, extras...)
CREATE TABLE ad_categories (
    id              SERIAL PRIMARY KEY,
    code            VARCHAR(30) NOT NULL UNIQUE,     -- 'SPOT'
    name            VARCHAR(100) NOT NULL,           -- 'Spot'
    unit_label      VARCHAR(20),                     -- 'secs' | 'mins' | 'words' | 'per hour'
    pricing_mode    VARCHAR(10) NOT NULL CHECK (pricing_mode IN ('TIMED','FLAT')),
    sort_order      INT NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. CATEGORY OPTIONS (the sizes/durations inside a category) -----------
-- Spot -> 15s, 30s, 45s, 60s | Sponsorship -> 5,10,15,30 mins | Announcement -> 1-50 words ...
-- For FLAT categories create one option, e.g. NEWS_MENTION -> 'Standard'.
CREATE TABLE ad_category_options (
    id              SERIAL PRIMARY KEY,
    category_id     INT NOT NULL REFERENCES ad_categories(id) ON DELETE CASCADE,
    code            VARCHAR(30) NOT NULL,            -- '30S'
    label           VARCHAR(50) NOT NULL,            -- '30 secs'
    value_from      INT,                             -- 30   (or 1 for '1-50 words')
    value_to        INT,                             -- 30   (or 50)
    sort_order      INT NOT NULL DEFAULT 0,
    UNIQUE (category_id, code)
);

-- 4. TIME SLOTS ----------------------------------------------------------
-- 'tier_label' is the asterisk code printed on the rate card (7*, 6*, 5*, 4*).
CREATE TABLE time_slots (
    id              SERIAL PRIMARY KEY,
    code            VARCHAR(20) NOT NULL UNIQUE,     -- 'MORNING'
    name            VARCHAR(50) NOT NULL,            -- 'Morning'
    day_type        VARCHAR(10) NOT NULL CHECK (day_type IN ('WEEKDAY','WEEKEND')),
    start_time      TIME NOT NULL,                   -- 05:00
    end_time        TIME NOT NULL,                   -- 12:00  (NIGHT: 22:00 -> 05:00 crosses midnight)
    tier_label      VARCHAR(5),                      -- '7*'
    sort_order      INT NOT NULL DEFAULT 0
);

-- 5. STATION <-> CATEGORY AVAILABILITY -----------------------------------
-- Admin switches a category on/off per station (e.g. Kids FM has no Obituary Jingle).
CREATE TABLE station_categories (
    station_id      INT NOT NULL REFERENCES radio_stations(id) ON DELETE CASCADE,
    category_id     INT NOT NULL REFERENCES ad_categories(id) ON DELETE CASCADE,
    is_available    BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (station_id, category_id)
);

-- 6. RATES (the core pricing table) --------------------------------------
-- A row = "this station sells this option in this slot for this price".
-- No row for a slot  => not available in that slot.
-- time_slot_id NULL  => FLAT item (applies all day).
-- Keep old rows with effective_to set, so price history is never lost.
CREATE TABLE ad_rates (
    id              SERIAL PRIMARY KEY,
    station_id      INT NOT NULL REFERENCES radio_stations(id) ON DELETE CASCADE,
    option_id       INT NOT NULL REFERENCES ad_category_options(id) ON DELETE CASCADE,
    time_slot_id    INT REFERENCES time_slots(id),
    price           NUMERIC(14,2) NOT NULL CHECK (price >= 0),
    currency        CHAR(3) NOT NULL DEFAULT 'NGN',
    effective_from  DATE NOT NULL DEFAULT CURRENT_DATE,
    effective_to    DATE,                            -- NULL = currently active
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (station_id, option_id, time_slot_id, effective_from)
);
CREATE INDEX idx_rates_lookup ON ad_rates (station_id, option_id, time_slot_id, effective_from);

-- 7. SPECIAL RULE: ALCOHOLIC BRANDS --------------------------------------
-- 8pm-12am for alcoholic brands is charged at the EVENING slot rate.
CREATE TABLE alcohol_rules (
    id              SERIAL PRIMARY KEY,
    station_id      INT REFERENCES radio_stations(id),  -- NULL = applies to all stations
    window_start    TIME NOT NULL DEFAULT '20:00',
    window_end      TIME NOT NULL DEFAULT '23:59:59',
    charge_as_slot  INT NOT NULL REFERENCES time_slots(id)   -- the EVENING slot
);

-- 8. SURCHARGES, VOLUME DISCOUNTS, TAXES ---------------------------------
CREATE TABLE surcharges (
    id              SERIAL PRIMARY KEY,
    code            VARCHAR(30) NOT NULL UNIQUE,     -- 'POLITICAL'
    name            VARCHAR(100) NOT NULL,           -- 'All political content'
    percent         NUMERIC(5,2) NOT NULL,           -- 100.00
    is_active       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE volume_discounts (
    id              SERIAL PRIMARY KEY,
    min_amount      NUMERIC(14,2) NOT NULL,
    max_amount      NUMERIC(14,2),                   -- NULL = 'and above'
    percent         NUMERIC(5,2) NOT NULL
);

CREATE TABLE tax_settings (
    code            VARCHAR(20) PRIMARY KEY,         -- 'VAT', 'NBC_LEVY'
    percent         NUMERIC(5,2) NOT NULL
);

-- =====================================================================
-- SEED DATA (from the January 2026 Port Harcourt rate card)
-- =====================================================================

INSERT INTO radio_stations (name, frequency, city, reach_note) VALUES
 ('Cool FM',      '95.9',  'Port Harcourt', 'PH, Ahoada, Degema, Yenagoa, Aba, Uyo, Owerri (~14m)'),
 ('Wazobia FM',   '94.1',  'Port Harcourt', 'PH, Ahoada, Degema, Yenagoa, Aba, Uyo, Owerri (~14m)'),
 ('Nigeria Info', '92.3',  'Port Harcourt', 'PH, Ahoada, Degema, Yenagoa, Aba, Uyo, Owerri (~14m)'),
 ('Kids FM',      '101.7', 'Port Harcourt', 'PH, Ahoada, Degema, Yenagoa, Aba, Uyo, Owerri (~14m)');

INSERT INTO ad_categories (code, name, unit_label, pricing_mode, sort_order) VALUES
 ('SPOT',           'Spot',                 'secs',     'TIMED', 1),
 ('HYPE',           'Hype',                 'mins',     'TIMED', 2),
 ('SPONSORSHIP',    'Program Sponsorship',  'mins',     'TIMED', 3),
 ('PRERECORDED',    'Pre-recorded Program', 'mins',     'TIMED', 4),
 ('ANNOUNCEMENT',   'Announcement',         'words',    'TIMED', 5),
 ('LIVE_APPEARANCE','Live Appearance',      'mins',     'FLAT',  6),
 ('TIME_CHECK',     'Time Check',           NULL,       'FLAT',  7),
 ('NEWS_MENTION',   'News Mention',         NULL,       'FLAT',  8),
 ('NEWS_COVERAGE',  'News Coverage',        NULL,       'FLAT',  9),
 ('OUTDOOR_BC',     'Outdoor Broadcast',    'per hour', 'FLAT',  10),
 ('JINGLE_PROD',    'Jingle Production',    NULL,       'FLAT',  11),
 ('OBITUARY',       'Obituary Jingle',      NULL,       'FLAT',  12);

INSERT INTO ad_category_options (category_id, code, label, value_from, value_to, sort_order)
SELECT c.id, o.code, o.label, o.vf, o.vt, o.so
FROM ad_categories c
JOIN (VALUES
  ('SPOT','15S','15 secs',15,15,1), ('SPOT','30S','30 secs',30,30,2),
  ('SPOT','45S','45 secs',45,45,3), ('SPOT','60S','60 secs',60,60,4),
  ('HYPE','2M','2 mins',2,2,1),
  ('SPONSORSHIP','5M','5 mins',5,5,1), ('SPONSORSHIP','10M','10 mins',10,10,2),
  ('SPONSORSHIP','15M','15 mins',15,15,3), ('SPONSORSHIP','30M','30 mins',30,30,4),
  ('PRERECORDED','5M','5 mins',5,5,1), ('PRERECORDED','10M','10 mins',10,10,2),
  ('PRERECORDED','15M','15 mins',15,15,3), ('PRERECORDED','30M','30 mins',30,30,4),
  ('ANNOUNCEMENT','W50','1-50 words',1,50,1), ('ANNOUNCEMENT','W75','51-75 words',51,75,2),
  ('ANNOUNCEMENT','W100','76-100 words',76,100,3),
  ('LIVE_APPEARANCE','10M','10 mins',10,10,1), ('LIVE_APPEARANCE','15M','15 mins',15,15,2),
  ('TIME_CHECK','STD','Top of the hour',NULL,NULL,1),
  ('NEWS_MENTION','STD','Standard',NULL,NULL,1),
  ('NEWS_COVERAGE','STD','Standard',NULL,NULL,1),
  ('OUTDOOR_BC','STD','Per hour',NULL,NULL,1),
  ('OBITUARY','STD','Over 1 min',NULL,NULL,1)
) AS o(cat, code, label, vf, vt, so) ON o.cat = c.code;

INSERT INTO time_slots (code, name, day_type, start_time, end_time, tier_label, sort_order) VALUES
 ('MORNING',   'Morning',            'WEEKDAY', '05:00', '12:00', '7*', 1),
 ('AFTERNOON', 'Afternoon',          'WEEKDAY', '12:00', '16:00', '6*', 2),
 ('EVENING',   'Evening',            'WEEKDAY', '16:00', '22:00', '7*', 3),
 ('NIGHT',     'Late evening/night', 'WEEKDAY', '22:00', '05:00', '5*', 4),
 ('WEEKEND',   'Weekend (all day)',  'WEEKEND', '00:00', '23:59', '4*', 5);

-- Alcoholic brands: 8pm-12am charged at the EVENING rate (all stations)
INSERT INTO alcohol_rules (station_id, window_start, window_end, charge_as_slot)
SELECT NULL, '20:00', '23:59:59', id FROM time_slots WHERE code = 'EVENING';

-- Surcharges
INSERT INTO surcharges (code, name, percent) VALUES
 ('POLITICAL',    'All political content',            100),
 ('MID_NEWS',     'Mid news jingle',                  100),
 ('DISPLACEMENT', 'Program displacement',             100),
 ('NEWS_ADJ',     'News adjacency',                   100),
 ('INDEPENDENT',  'Independent program',              100),
 ('FIXED_TIME',   'Fixed time',                       100),
 ('FIXED_RANGE',  'Fixed range (within 2 hours)',      50),
 ('SIT_IN',       'Sponsorship with sit-in interview', 50);

-- Volume discounts
INSERT INTO volume_discounts (min_amount, max_amount, percent) VALUES
 (100000,  150000, 1.0), (150000,  300000, 1.5), (300000,  450000, 2.0),
 (450000,  700000, 3.0), (700000, 1000000, 3.5), (1000000, 2000000, 4.0),
 (2000000, 3000000, 5.0), (3000000, 5000000, 7.5), (5000000, NULL, 10.0);

INSERT INTO tax_settings VALUES ('VAT', 7.5), ('NBC_LEVY', 1.5);

-- Example rates: Cool FM spots (morning / afternoon / evening / night / weekend)
INSERT INTO ad_rates (station_id, option_id, time_slot_id, price)
SELECT s.id, o.id, t.id, r.price
FROM (VALUES
  ('15S','MORNING',3750),('15S','AFTERNOON',3250),('15S','EVENING',3750),('15S','NIGHT',3000),('15S','WEEKEND',2500),
  ('30S','MORNING',5875),('30S','AFTERNOON',5125),('30S','EVENING',5875),('30S','NIGHT',4750),('30S','WEEKEND',3750),
  ('45S','MORNING',7375),('45S','AFTERNOON',6375),('45S','EVENING',7375),('45S','NIGHT',6000),('45S','WEEKEND',4875),
  ('60S','MORNING',9375),('60S','AFTERNOON',8500),('60S','EVENING',9375),('60S','NIGHT',8000),('60S','WEEKEND',7250)
) AS r(opt, slot, price)
JOIN radio_stations s ON s.name = 'Cool FM'
JOIN ad_categories c ON c.code = 'SPOT'
JOIN ad_category_options o ON o.category_id = c.id AND o.code = r.opt
JOIN time_slots t ON t.code = r.slot;

-- Example FLAT rate: Cool FM news mention
INSERT INTO ad_rates (station_id, option_id, time_slot_id, price)
SELECT s.id, o.id, NULL, 50000
FROM radio_stations s
JOIN ad_categories c ON c.code = 'NEWS_MENTION'
JOIN ad_category_options o ON o.category_id = c.id
WHERE s.name = 'Cool FM';

-- =====================================================================
-- PRICE LOOKUP (what the app runs when a customer picks an advert)
-- Inputs: :station_id, :option_id, :air_date, :air_time, :is_alcoholic
-- =====================================================================
/*
WITH slot AS (
  SELECT COALESCE(
    -- alcohol override: 8pm-12am -> evening slot
    (SELECT ar.charge_as_slot FROM alcohol_rules ar
      WHERE :is_alcoholic
        AND (ar.station_id IS NULL OR ar.station_id = :station_id)
        AND :air_time BETWEEN ar.window_start AND ar.window_end
        AND EXTRACT(ISODOW FROM :air_date::date) <= 5
      LIMIT 1),
    -- normal slot matching day type and time (handles NIGHT crossing midnight)
    (SELECT ts.id FROM time_slots ts
      WHERE ts.day_type = CASE WHEN EXTRACT(ISODOW FROM :air_date::date) >= 6
                               THEN 'WEEKEND' ELSE 'WEEKDAY' END
        AND ( (ts.start_time <= ts.end_time AND :air_time >= ts.start_time AND :air_time < ts.end_time)
           OR (ts.start_time >  ts.end_time AND (:air_time >= ts.start_time OR :air_time < ts.end_time)) )
      LIMIT 1)
  ) AS id
)
SELECT r.price
FROM ad_rates r
LEFT JOIN slot ON TRUE
WHERE r.station_id = :station_id
  AND r.option_id  = :option_id
  AND r.is_active
  AND (r.time_slot_id = slot.id OR r.time_slot_id IS NULL)     -- NULL = flat item
  AND r.effective_from <= :air_date
  AND (r.effective_to IS NULL OR r.effective_to >= :air_date)
ORDER BY r.effective_from DESC
LIMIT 1;

-- Then in app code:
-- total = price * quantity
-- total += total * (sum of selected surcharges %)
-- total -= total * (volume discount % where total BETWEEN min_amount AND max_amount)
-- grand total = total + VAT 7.5% + NBC levy 1.5%
*/