INSERT INTO permit_type (type_name, min_day, max_day) VALUES
  ('annual',          1,  30),
  ('sickness',      1,  NULL),
  ('motherhood',    98, 98),
  ('fatherhood',    3,  3),
  ('mariage',    1,  3),
  ('death',      1,  3),
  ('special',   1,  10)
ON CONFLICT (type_name) DO NOTHING;

INSERT INTO services (service_initials, description) VALUES
  ('DSI', 'Direction des Systèmes d''Information : gère l''infrastructure informatique, les réseaux, les applications et la sécurité des données de l''institution, et assure l''assistance technique aux utilisateurs.'),
  ('RH',  'Service des Ressources Humaines : gère le personnel civil et militaire, notamment les dossiers administratifs, les congés et permissions, les absences et les carrières.')
ON CONFLICT (service_initials) DO UPDATE
  SET description = EXCLUDED.description;
