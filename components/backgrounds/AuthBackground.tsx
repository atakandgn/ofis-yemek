import React, { lazy, Suspense, useState } from "react";

/**
 * Giriş/kayıt ekranının rastgele WebGL arka planı.
 * Üç arka plan da ayrı paketlerde tembel yüklenir; yalnızca seçilen indirilir.
 * Yüklenene kadar sayfa zaten siyah olduğu için yedek gösterim gerekmez.
 */
const backgrounds = [
  lazy(() => import("../LightTunnel")),
  lazy(() => import("./LightRays")),
  lazy(() => import("./MoltenMetal")),
];

const AuthBackground: React.FC = () => {
  const [Background] = useState(
    () => backgrounds[Math.floor(Math.random() * backgrounds.length)],
  );
  return (
    <Suspense fallback={null}>
      <Background />
    </Suspense>
  );
};

export default AuthBackground;
