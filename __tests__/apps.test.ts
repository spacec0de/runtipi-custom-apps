import { expect, test, describe } from "bun:test";
import { appInfoSchema } from "@runtipi/common/schemas";
import { fromError } from "zod-validation-error";
import { type } from "arktype";
import jsyaml from "js-yaml";
import fs from "node:fs";
import path from "node:path";

type ComposeService = { image?: string; "x-runtipi"?: { is_main?: boolean; internal_port?: number | string } };
type Compose = { services: Record<string, ComposeService>; "x-runtipi"?: { schema_version?: number } };

const appsDir = path.join(process.cwd(), "apps");
const apps = fs.readdirSync(appsDir).filter((a) => fs.statSync(path.join(appsDir, a)).isDirectory());
const read = (app: string, file: string) => {
  try {
    return fs.readFileSync(path.join(appsDir, app, file), "utf-8");
  } catch {
    return null;
  }
};

describe("each app should have the required files", () => {
  for (const app of apps) {
    for (const file of ["config.json", "docker-compose.yml", "metadata/logo.jpg", "metadata/description.md"]) {
      test(`app ${app} should have ${file}`, () => {
        expect(read(app, file)).not.toBeNull();
      });
    }
  }
});

describe("each app should have a valid config.json", () => {
  for (const app of apps) {
    test(`app ${app} config.json`, () => {
      const config = JSON.parse(read(app, "config.json") || "{}");
      const parsed = appInfoSchema.omit("urn")(config);
      if (parsed instanceof type.errors) {
        console.error(`config.json for ${app}:`, fromError(parsed).toString());
      }
      expect(parsed instanceof type.errors).toBe(false);
      expect(config.id).toBe(app);
      expect(config.dynamic_config).toBe(true);
      for (const field of config.form_fields ?? []) {
        if (field.type === "random") expect(Boolean(field.required)).toBe(false);
      }
    });
  }
});

describe("each app should have a valid docker-compose.yml", () => {
  for (const app of apps) {
    test(`app ${app} docker-compose.yml`, () => {
      const compose = jsyaml.load(read(app, "docker-compose.yml") || "") as Compose;
      const config = JSON.parse(read(app, "config.json") || "{}");

      expect(compose["x-runtipi"]?.schema_version).toBe(2);

      const mains = Object.values(compose.services).filter((s) => s["x-runtipi"]?.is_main);
      expect(mains.length).toBe(1);
      expect(mains[0]?.["x-runtipi"]?.internal_port).toBeDefined();

      const image = compose.services[app]?.image ?? mains[0]?.image;
      expect(image).toBeDefined();
      const tag = image!.split(":").pop();
      expect(tag).not.toBe("latest");
      expect(tag).toBe(config.version);
    });
  }
});
