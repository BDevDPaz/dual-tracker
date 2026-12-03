/**
 * Plugin local de Expo — reglas de extracción de datos de Android.
 * ============================================================================
 * Complementa `android.allowBackup: false` de app.json (PR #76). Ese atributo
 * apaga la copia automática en la nube y la copia por ADB, pero desde
 * Android 12 (API 31) ya NO detiene la transferencia de teléfono a teléfono:
 * esa vía se gobierna con `android:dataExtractionRules` y su XML.
 *
 * Este plugin, en cada prebuild:
 *  1. Fija `android:dataExtractionRules="@xml/data_extraction_rules"` en el
 *     <application> del AndroidManifest.xml generado.
 *  2. Escribe `res/xml/data_extraction_rules.xml` excluyendo TODOS los
 *     dominios (root, file, database, sharedpref, external) tanto de la copia
 *     en la nube como de la transferencia entre dispositivos.
 *
 * Motivo: la app guarda jornadas, evidencia y expedientes sellados. Ninguna
 * copia del sistema debe sacarlos del teléfono; la única vía de restauración
 * es el flujo propio de la app (exportar e importar el expediente, que se
 * verifica tras restaurar). Criterio OWASP MASVS-STORAGE-2 / MASWE-0006:
 * los datos sensibles se excluyen de las copias.
 *
 * Sin dependencias nuevas: usa solo `expo/config-plugins`, que ya trae Expo.
 */
const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<!--
  Reglas de extracción de datos (Android 12+). Lo genera el plugin local
  plugins/withDataExtractionRules.js en cada prebuild; no editar a mano en
  android/ porque esa carpeta se regenera.
  Exclusión total: ni la copia en la nube ni la transferencia de teléfono a
  teléfono sacan datos de la app. La restauración válida es la del flujo
  propio de expedientes de la app.
-->
<data-extraction-rules>
    <cloud-backup>
        <exclude domain="root" path="." />
        <exclude domain="file" path="." />
        <exclude domain="database" path="." />
        <exclude domain="sharedpref" path="." />
        <exclude domain="external" path="." />
    </cloud-backup>
    <device-transfer>
        <exclude domain="root" path="." />
        <exclude domain="file" path="." />
        <exclude domain="database" path="." />
        <exclude domain="sharedpref" path="." />
        <exclude domain="external" path="." />
    </device-transfer>
</data-extraction-rules>
`;

function withDataExtractionRules(config) {
  config = withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application[0];
    application.$["android:dataExtractionRules"] = "@xml/data_extraction_rules";
    return config;
  });

  config = withDangerousMod(config, [
    "android",
    async (config) => {
      const xmlDir = path.join(
        config.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "xml",
      );
      await fs.promises.mkdir(xmlDir, { recursive: true });
      await fs.promises.writeFile(path.join(xmlDir, "data_extraction_rules.xml"), RULES_XML, "utf8");
      return config;
    },
  ]);

  return config;
}

module.exports = withDataExtractionRules;
