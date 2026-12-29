/** The tests know no real production, also when they are begun from a shell that names one. */
for (const name of Object.keys(process.env)) if (name.startsWith('GREENLIGHT_')) delete process.env[name];
