/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets a phone on the same Wi-Fi open the dev server (http://192.168.x.x:3000).
  // `*` matches exactly one part of the IP address.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  // pg and exceljs are Node.js libraries: keep them out of the bundler.
  serverExternalPackages: ["pg", "exceljs"],
};

export default nextConfig;
