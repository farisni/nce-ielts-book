import createMDX from "@next/mdx";
import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

/**
 * 局域网访问支持
 *
 * Next 16 默认会拦截来自非本机 hostname 的 dev 资源请求（chunk / HMR / 字体），
 * 所以用手机或其它设备访问 http://<局域网IP>:3006 时会白屏（页面骨架在，JS 403）。
 * 这里自动收集本机所有非回环 IPv4 地址；也可用环境变量补充：
 *   ALLOWED_DEV_ORIGINS="192.168.8.241,my-mac.local" npm run dev
 */
function allowedDevOrigins(): string[] {
  const fromEnv = (process.env.ALLOWED_DEV_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const fromInterfaces = Object.values(networkInterfaces())
    .flat()
    .filter((net) => net && net.family === "IPv4" && !net.internal)
    .map((net) => net!.address);

  return Array.from(new Set([...fromEnv, ...fromInterfaces]));
}

const nextConfig: NextConfig = {
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  allowedDevOrigins: allowedDevOrigins(),
  turbopack: {
    root: process.cwd(),
  },
};

export default createMDX()(nextConfig);
