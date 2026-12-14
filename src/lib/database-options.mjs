/** @param {Record<string, string | undefined>} env */
export const databaseOptions = (env) => {
  const {
    MARIADB_HOST: host,
    MARIADB_PORT: portSetting,
    MARIADB_DATABASE: database,
    MARIADB_USER: user,
    MARIADB_PASSWORD: password,
  } = env;

  if (!host || !portSetting || !database || !user || !password) {
    throw new Error("Missing MariaDB connection settings.");
  }

  const port = Number(portSetting);
  if (
    !/^\d+$/.test(portSetting) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("Invalid MariaDB port.");
  }

  return { host, port, database, user, password };
};
