"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { PasswordInput } from "@/components/ui/password-input";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  createStorageLocation,
  updateStorageLocation,
} from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { LOCATION_NAME, type Location } from "./storage";

interface Values {
  name: string;
  endpoint: string;
  region: string;
  bucket: string;
  forcePathStyle: boolean;
  publicBaseUrl: string;
  uploadUrl: string;
  isPublicBucket: boolean;
  accessKeyId: string;
  secretAccessKey: string;
}

type Field = keyof Values;

const start = (location: Location | null): Values => ({
  name: location?.name ?? "",
  endpoint: location?.endpoint ?? "",
  region: location?.region ?? "",
  bucket: location?.bucket ?? "",
  forcePathStyle: location?.forcePathStyle ?? true,
  publicBaseUrl: location?.publicBaseUrl ?? "",
  uploadUrl: location?.uploadUrl ?? "",
  isPublicBucket: location?.isPublicBucket ?? false,
  // Never filled back: the server keeps them sealed and answers only a fingerprint.
  accessKeyId: "",
  secretAccessKey: "",
});

const isAddress = (value: string) => /^https?:\/\/\S{1,}$/i.test(value) && value.length >= 8;

/** What is wrong with the form, field by field, as word keys. */
function problems(values: Values, creating: boolean): Partial<Record<Field, string>> {
  const found: Partial<Record<Field, string>> = {};
  const name = values.name.trim();
  if (creating && (!LOCATION_NAME.test(name) || name === "local")) found.name = "name-invalid";
  if (!isAddress(values.endpoint.trim())) found.endpoint = "address-invalid";
  if (values.bucket.trim() === "") found.bucket = "bucket-required";
  if (values.publicBaseUrl.trim() !== "" && !isAddress(values.publicBaseUrl.trim()))
    found.publicBaseUrl = "address-invalid";
  if (values.uploadUrl.trim() !== "" && !isAddress(values.uploadUrl.trim()))
    found.uploadUrl = "address-invalid";
  const key = values.accessKeyId.trim() !== "";
  const secret = values.secretAccessKey !== "";
  if (creating) {
    if (!key) found.accessKeyId = "credential-required";
    if (!secret) found.secretAccessKey = "credential-required";
  } else if (key !== secret) {
    found[key ? "secretAccessKey" : "accessKeyId"] = "credential-pair";
  }
  return found;
}

/** Only what changed, against the revision it was read at. */
function changes(values: Values, before: Location): Body<"updateStorageLocation"> {
  const body: Body<"updateStorageLocation"> = { revision: before.revision };
  const endpoint = values.endpoint.trim();
  const bucket = values.bucket.trim();
  const region = values.region.trim();
  const publicBaseUrl = values.publicBaseUrl.trim();
  const uploadUrl = values.uploadUrl.trim();
  if (endpoint !== before.endpoint) body.endpoint = endpoint;
  if (bucket !== before.bucket) body.bucket = bucket;
  if (region !== "" && region !== before.region) body.region = region;
  if (values.forcePathStyle !== before.forcePathStyle) body.forcePathStyle = values.forcePathStyle;
  if (publicBaseUrl !== before.publicBaseUrl) body.publicBaseUrl = publicBaseUrl;
  if (uploadUrl !== (before.uploadUrl ?? "")) body.uploadUrl = uploadUrl === "" ? null : uploadUrl;
  if (values.isPublicBucket !== before.isPublicBucket) body.isPublicBucket = values.isPublicBucket;
  if (values.accessKeyId.trim() !== "") {
    body.accessKeyId = values.accessKeyId.trim();
    body.secretAccessKey = values.secretAccessKey;
  }
  return body;
}

/**
 * A bucket the panel keeps the settings of: made here, or changed.
 *
 * The credential is write-only. Editing shows whether one is set and the
 * fingerprint of its access key, and leaves both inputs empty: left empty, the
 * credential stays; typed, both halves go together. A location that holds
 * files keeps its endpoint and its bucket, and the form says so before anybody
 * types, because the rows name the objects as being there.
 */
export function LocationDialog({
  location,
  holds,
  onClose,
}: {
  location: Location | null;
  holds: boolean;
  onClose: () => void;
}) {
  const { perform, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const creating = location === null;
  const [values, setValues] = React.useState(() => start(location));
  const [shown, setShown] = React.useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const set =
    <K extends Field>(field: K) =>
    (value: Values[K]) =>
      setValues((now) => ({ ...now, [field]: value }));
  const text = (field: Field) => ({
    value: values[field] as string,
    disabled: saving,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => set(field)(event.target.value),
  });
  const error = (field: Field) => (shown[field] ? words(shown[field]!) : undefined);

  const save = async () => {
    const found = problems(values, creating);
    setShown(found);
    if (Object.keys(found).length > 0) return;
    setFailure(null);
    let request: Parameters<typeof perform>;
    if (creating) {
      const body: Body<"createStorageLocation"> = {
        name: values.name.trim(),
        endpoint: values.endpoint.trim(),
        bucket: values.bucket.trim(),
        forcePathStyle: values.forcePathStyle,
        isPublicBucket: values.isPublicBucket,
        accessKeyId: values.accessKeyId.trim(),
        secretAccessKey: values.secretAccessKey,
        ...(values.region.trim() ? { region: values.region.trim() } : {}),
        ...(values.publicBaseUrl.trim() ? { publicBaseUrl: values.publicBaseUrl.trim() } : {}),
        ...(values.uploadUrl.trim() ? { uploadUrl: values.uploadUrl.trim() } : {}),
      };
      request = [createStorageLocation, { body }];
    } else {
      const body = changes(values, location);
      if (Object.keys(body).length < 2) return setFailure(words("nothing-to-save"));
      request = [updateStorageLocation, { params: { name: location.name }, body }];
    }
    setSaving(true);
    try {
      await perform(...request);
      toast({
        title: words(creating ? "location-created" : "location-saved", {
          name: creating ? values.name.trim() : location.name,
        }),
        variant: "success",
      });
      onClose();
    } catch (failed) {
      setFailure(isAppError(failed) ? failed.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader
        title={creating ? words("new-location") : words("edit-title", { name: location.name })}
        description={words("location-body")}
      />
      <ModalBody scroll>
        <form
          id="storage-location"
          noValidate
          autoComplete="off"
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!saving) void save();
          }}
        >
          {failure !== null && (
            <div role="alert">
              <Alert variant="danger" title={tPages("not-saved")} message={failure} />
            </div>
          )}
          {creating && (
            <FormField
              label={words("field.name")}
              description={words("field.name-help")}
              error={error("name")}
              required
            >
              <Input dir="ltr" spellCheck={false} {...text("name")} />
            </FormField>
          )}
          {holds && <Note tone="info">{words("kept-endpoint")}</Note>}
          <FormField
            label={words("field.endpoint")}
            description={words("field.endpoint-help")}
            error={error("endpoint")}
            required
          >
            <Input
              dir="ltr"
              type="url"
              spellCheck={false}
              {...text("endpoint")}
              disabled={saving || holds}
            />
          </FormField>
          <FormField label={words("field.bucket")} error={error("bucket")} required>
            <Input dir="ltr" spellCheck={false} {...text("bucket")} disabled={saving || holds} />
          </FormField>
          <FormField label={words("field.region")} description={words("field.region-help")}>
            <Input dir="ltr" spellCheck={false} {...text("region")} />
          </FormField>
          <FormField
            label={words("field.path-style")}
            description={words("field.path-style-help")}
            orientation="horizontal"
          >
            <Switch
              checked={values.forcePathStyle}
              disabled={saving}
              onCheckedChange={set("forcePathStyle")}
            />
          </FormField>
          <FormField
            label={words("field.public-base-url")}
            description={words("field.public-base-url-help")}
            error={error("publicBaseUrl")}
          >
            <Input dir="ltr" type="url" spellCheck={false} {...text("publicBaseUrl")} />
          </FormField>
          <FormField
            label={words("field.upload-url")}
            description={words("field.upload-url-help")}
            error={error("uploadUrl")}
          >
            <Input dir="ltr" type="url" spellCheck={false} {...text("uploadUrl")} />
          </FormField>
          <FormField
            label={words("field.public")}
            description={words("field.public-help")}
            orientation="horizontal"
          >
            <Switch
              checked={values.isPublicBucket}
              disabled={saving}
              onCheckedChange={set("isPublicBucket")}
            />
          </FormField>
          <fieldset className="flex flex-col gap-4">
            <legend className="text-theme-sm text-foreground mb-2 font-medium">
              {words("credentials")}
            </legend>
            <p className="text-theme-sm text-foreground-muted leading-prose">
              {creating
                ? words("credentials-new")
                : words("credentials-set", { fingerprint: location.credentialsFingerprint })}
            </p>
            <FormField
              label={words("field.access-key")}
              error={error("accessKeyId")}
              required={creating}
            >
              <Input dir="ltr" spellCheck={false} autoComplete="off" {...text("accessKeyId")} />
            </FormField>
            <FormField
              label={words("field.secret-key")}
              error={error("secretAccessKey")}
              required={creating}
            >
              <PasswordInput dir="ltr" autoComplete="new-password" {...text("secretAccessKey")} />
            </FormField>
          </fieldset>
        </form>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          {tPages("cancel")}
        </Button>
        <Button type="submit" form="storage-location" loading={saving}>
          {creating ? words("create") : words("save")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
