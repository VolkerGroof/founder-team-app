-- Profile pictures: a small resized image (data URL, max ~256px) stored on the profile.
alter table ft_profiles add column if not exists avatar_url text;

notify pgrst, 'reload schema';
