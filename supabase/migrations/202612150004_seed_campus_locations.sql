-- FindIt AI: Seed Campus Locations for Custom Interactive Campus Map

insert into public.campus_locations (short_code, name, description, grid_x, grid_y)
values
  ('LIB', 'Central Library', 'Reading halls, study pods, and main circulation desk', 46.00, 32.00),
  ('SUN', 'Student Union', 'Campus lounge, club offices, and info counter', 30.00, 56.00),
  ('ENG', 'Engineering Block A', 'Computer science labs, auditorium, and atrium', 72.00, 28.00),
  ('SCI', 'Science & Labs Wing', 'Chemistry, physics, and innovation labs', 76.00, 58.00),
  ('CAF', 'Main Cafeteria', 'Dining court, coffee kiosk, and outdoor patio', 50.00, 74.00),
  ('LHC', 'Lecture Hall Complex', 'Main lecture theaters and seminar rooms', 18.00, 38.00),
  ('SPT', 'Sports Complex', 'Gymnasium, lockers, and track field', 24.00, 16.00),
  ('HST', 'Hostel Courtyard', 'Residential quad and shuttle stop', 74.00, 82.00)
on conflict (short_code) do update
  set name = excluded.name,
      description = excluded.description,
      grid_x = excluded.grid_x,
      grid_y = excluded.grid_y;
