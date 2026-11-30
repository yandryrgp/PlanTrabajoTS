import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { execFileSync } from 'node:child_process';

export interface TlsAssets {
  certPath: string;
  keyPath: string;
  caCertPath: string | null;
  source: 'env' | 'project-certs' | 'local-ca';
  lanHosts: string[];
}

const DNS_HOST_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export function sanitizeSanHosts(hosts: string[]): { ips: string[]; dns: string[] } {
  const ips = new Set<string>(['127.0.0.1', '::1']);
  const dns = new Set<string>(['localhost', 'plantrabajo.home.arpa']);

  for (const raw of hosts) {
    const value = String(raw || '').trim();
    if (!value || value.length > 120) continue;
    if (net.isIP(value) !== 0) {
      ips.add(value);
    } else if (DNS_HOST_REGEX.test(value)) {
      dns.add(value.toLowerCase());
    }
  }

  return { ips: Array.from(ips), dns: Array.from(dns) };
}

export function detectLanHosts(): string[] {
  const found = new Set<string>([
    '192.168.1.100',
    '192.168.0.100',
    '10.0.0.100',
    '127.0.0.1',
    'localhost',
    'plantrabajo.home.arpa',
  ]);
  const host = os.hostname();
  if (host && DNS_HOST_REGEX.test(host)) {
    found.add(host.toLowerCase());
  }
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (!entry.internal && entry.family === 'IPv4' && net.isIP(entry.address) === 4) {
        found.add(entry.address);
      }
    }
  }
  return Array.from(found);
}

function fileExists(filePath: string | undefined): filePath is string {
  return Boolean(filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile());
}

function getLocalCertPaths(dataDir: string) {
  const certDir = path.resolve(dataDir, 'certs');
  return {
    certDir,
    caCertPath: path.join(certDir, 'plantrabajo-ca.crt'),
    caKeyPath: path.join(certDir, 'plantrabajo-ca.key'),
    certPath: path.join(certDir, 'plantrabajo-cert.pem'),
    keyPath: path.join(certDir, 'plantrabajo-key.pem'),
    csrPath: path.join(certDir, 'plantrabajo-server.csr'),
    extPath: path.join(certDir, 'plantrabajo-ext.cnf'),
    caExtPath: path.join(certDir, 'plantrabajo-ca.cnf'),
    metaPath: path.join(certDir, 'san-hosts.json'),
  };
}

function ensureOpenSslAvailable(): boolean {
  try {
    execFileSync('openssl', ['version'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

function buildSanExtensionConfig(ips: string[], dns: string[]): string {
  const sanEntries: string[] = [];
  dns.forEach((name, idx) => sanEntries.push(`DNS.${idx + 1} = ${name}`));
  ips.forEach((ip, idx) => sanEntries.push(`IP.${idx + 1} = ${ip}`));

  return [
    '[req]',
    'distinguished_name = req_dn',
    'prompt = no',
    '',
    '[req_dn]',
    'CN = PlanTrabajo LAN',
    '',
    '[v3_server]',
    'basicConstraints = CA:FALSE',
    'keyUsage = critical, digitalSignature, keyEncipherment',
    'extendedKeyUsage = serverAuth',
    'subjectKeyIdentifier = hash',
    'authorityKeyIdentifier = keyid,issuer',
    'subjectAltName = @alt_names',
    '',
    '[alt_names]',
    ...sanEntries,
    '',
  ].join('\n');
}

function buildCaConfig(): string {
  return [
    '[req]',
    'distinguished_name = req_dn',
    'x509_extensions = v3_ca',
    'prompt = no',
    '',
    '[req_dn]',
    'O = PlanTrabajo',
    'CN = PlanTrabajo Local Root CA',
    '',
    '[v3_ca]',
    'basicConstraints = critical, CA:TRUE',
    'keyUsage = critical, digitalSignature, cRLSign, keyCertSign',
    'subjectKeyIdentifier = hash',
    'authorityKeyIdentifier = keyid:always,issuer',
    '',
  ].join('\n');
}

export function generateOrUpdateLocalCerts(dataDir: string, extraHosts: string[] = []): TlsAssets | null {
  if (!ensureOpenSslAvailable()) {
    return null;
  }

  const paths = getLocalCertPaths(dataDir);
  fs.mkdirSync(paths.certDir, { recursive: true });

  const detectedHosts = detectLanHosts();
  const combinedInput = [...detectedHosts, ...extraHosts];
  const { ips, dns } = sanitizeSanHosts(combinedInput);
  const sanSignature = JSON.stringify({ ips: [...ips].sort(), dns: [...dns].sort() });

  const hasCa = fileExists(paths.caCertPath) && fileExists(paths.caKeyPath);
  if (!hasCa) {
    fs.writeFileSync(paths.caExtPath, buildCaConfig(), { encoding: 'utf8', mode: 0o600 });
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-new',
        '-nodes',
        '-newkey',
        'rsa:2048',
        '-sha256',
        '-days',
        '3650',
        '-config',
        paths.caExtPath,
        '-keyout',
        paths.caKeyPath,
        '-out',
        paths.caCertPath,
      ],
      { stdio: 'pipe' },
    );
    try {
      fs.chmodSync(paths.caKeyPath, 0o600);
    } catch { /* ignore chmod errors on Windows */ }
  }

  let existingMeta = '';
  if (fileExists(paths.metaPath)) {
    try {
      existingMeta = fs.readFileSync(paths.metaPath, 'utf8');
    } catch {
      existingMeta = '';
    }
  }

  const hasLeaf = fileExists(paths.certPath) && fileExists(paths.keyPath);
  if (!hasLeaf || existingMeta !== sanSignature) {
    const extConfig = buildSanExtensionConfig(ips, dns);
    fs.writeFileSync(paths.extPath, extConfig, { encoding: 'utf8', mode: 0o600 });

    execFileSync(
      'openssl',
      [
        'req',
        '-new',
        '-nodes',
        '-newkey',
        'rsa:2048',
        '-config',
        paths.extPath,
        '-keyout',
        paths.keyPath,
        '-out',
        paths.csrPath,
      ],
      { stdio: 'pipe' },
    );

    execFileSync(
      'openssl',
      [
        'x509',
        '-req',
        '-in',
        paths.csrPath,
        '-CA',
        paths.caCertPath,
        '-CAkey',
        paths.caKeyPath,
        '-CAcreateserial',
        '-out',
        paths.certPath,
        '-days',
        '825',
        '-sha256',
        '-extfile',
        paths.extPath,
        '-extensions',
        'v3_server',
      ],
      { stdio: 'pipe' },
    );

    try {
      fs.chmodSync(paths.keyPath, 0o600);
    } catch { /* ignore chmod errors on Windows */ }
    fs.writeFileSync(paths.metaPath, sanSignature, 'utf8');
  }

  return {
    certPath: paths.certPath,
    keyPath: paths.keyPath,
    caCertPath: paths.caCertPath,
    source: 'local-ca',
    lanHosts: [...ips.filter(ip => ip !== '127.0.0.1' && ip !== '::1'), ...dns],
  };
}

export function resolveTlsAssets(options: {
  appRoot: string;
  dataDir: string;
  extraHosts?: string[];
}): TlsAssets | null {
  const { appRoot, dataDir, extraHosts = [] } = options;
  const detectedLanHosts = detectLanHosts();

  const envCert = process.env.TLS_CERT_FILE ? path.resolve(process.env.TLS_CERT_FILE) : undefined;
  const envKey = process.env.TLS_KEY_FILE ? path.resolve(process.env.TLS_KEY_FILE) : undefined;
  if (fileExists(envCert) && fileExists(envKey)) {
    return {
      certPath: envCert,
      keyPath: envKey,
      caCertPath: null,
      source: 'env',
      lanHosts: detectedLanHosts,
    };
  }

  const projectCert = path.join(appRoot, 'certs', 'plantrabajo-cert.pem');
  const projectKey = path.join(appRoot, 'certs', 'plantrabajo-key.pem');
  if (fileExists(projectCert) && fileExists(projectKey)) {
    return {
      certPath: projectCert,
      keyPath: projectKey,
      caCertPath: null,
      source: 'project-certs',
      lanHosts: detectedLanHosts,
    };
  }

  return generateOrUpdateLocalCerts(dataDir, extraHosts);
}

export function getLocalCaCertPath(dataDir: string): string | null {
  const { caCertPath } = getLocalCertPaths(dataDir);
  return fileExists(caCertPath) ? caCertPath : null;
}
