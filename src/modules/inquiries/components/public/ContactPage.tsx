import {
  InformationFields,
  useInquiryInformation,
  validateInformation,
} from "./InformationFields";
import { Turnstile } from "./Turnstile";
import { createInquirySubmitter } from "../../services/publicInquirySubmission";
import {
  IconArrowDown,
  IconArrowUpRight,
  IconLoader2,
  IconMail,
  IconPaperclip,
  IconPhone,
  IconSend,
  IconX,
} from "@tabler/icons-react";
import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { toast } from "sonner";
import { useAuth } from "@/modules/auth/context/AuthContext";
import {
  officeService,
  getOfficeMapLinks,
  type Office,
} from "@/modules/logistics/services/officeService";
import type { Province } from "@/modules/logistics/services/provinceService";
import { Button } from "@/shared/components/ui/button";
import {
  FileUpload,
  FileUploadItem,
  FileUploadItemDelete,
  FileUploadItemMetadata,
  FileUploadItemPreview,
  FileUploadList,
  FileUploadTrigger,
} from "@/shared/components/ui/file-upload";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { API_CONFIG } from "@/shared/config/api.config";
import type { ApiResponse } from "@/shared/types/api.types";
import { apiClient } from "@/shared/utils/apiClient";
import styles from "./ContactPage.module.css";

interface Department {
  id: number;
  name: string;
  displayName?: string;
}

const initialForm = { subject: "", office: "", department: "", message: "" };

const officeRegionNames = new Map([
  ["AREA 1", "Eastern"],
  ["AREA 2", "Central"],
  ["AREA 3", "Southern"],
]);

const departmentContacts = [
  {
    title: "Shipping Agency",
    description: "Port operations, vessel services, and agency representation",
    manager: "DUC TUYEN (Mr)",
    role: "Manager",
    email: "ship.agency@seatrans.com.vn",
    phone: "+84 91-428-2649",
  },
  {
    title: "Chartering & Ship-Broking",
    description: "Vessel chartering, sale & purchase, and market intelligence",
    manager: "DUY CONG (Mr)",
    role: "Manager",
    email: "chartering@seatrans.com.vn",
    phone: "+84 90-500-1077",
  },
  {
    title: "Freight Forwarding & Logistics",
    description:
      "Multi-modal transport, warehousing, and supply chain solutions",
    manager: "Ta Thi Thao Ly (Ms)",
    role: "Manager",
    email: "total.logistics@seatrans.com.vn",
    phone: "+84 90-581-2679",
  },
  {
    title: "IM-EXPORT Customs Clearance",
    description: "Import/export documentation and customs compliance",
    manager: "Duy Tuan (Mr)",
    role: "Customs Expert",
    email: "customs.svc@seatrans.com.vn",
    phone: "+84 90-104-7477",
  },
];

function phoneHref(number: string) {
  return `tel:${number.replace(/[^\d+]/g, "")}`;
}

export function ContactPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { information, changeInformation } = useInquiryInformation();
  const [turnstileToken, setTurnstileToken] = useState("");
  const [challengeKey, setChallengeKey] = useState(0);
  const submitter = useRef(createInquirySubmitter());
  const [offices, setOffices] = useState<Office[]>([]);
  const [selectedOffice, setSelectedOffice] = useState<Office | null>(null);
  const [officesLoading, setOfficesLoading] = useState(true);
  const [officesError, setOfficesError] = useState(false);
  const [officesRetryKey, setOfficesRetryKey] = useState(0);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [provincesWithPorts, setProvincesWithPorts] = useState<Province[]>([]);
  const [formData, setFormData] = useState(initialForm);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fileError, setFileError] = useState("");
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    officeService
      .getActiveOffices(controller.signal)
      .then((activeOffices) => {
        if (controller.signal.aborted) return;
        setOffices(activeOffices);
        setSelectedOffice(
          (current) =>
            activeOffices.find((office) => office.id === current?.id) ||
            activeOffices.find((office) => office.isHeadquarter) ||
            activeOffices[0] ||
            null,
        );
        setOfficesLoading(false);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Error fetching offices:", error);
        setOffices([]);
        setSelectedOffice(null);
        setOfficesError(true);
        setOfficesLoading(false);
      });

    return () => controller.abort();
  }, [officesRetryKey]);

  useEffect(() => {
    const controller = new AbortController();
    const options = { skipAuth: true, signal: controller.signal };

    Promise.allSettled([
      apiClient
        .get<ApiResponse<Department[]>>(
          API_CONFIG.SERVICE_TYPES.ACTIVE,
          options,
        )
        .then((response) => response.json()),
      apiClient
        .get<ApiResponse<Province[]>>(API_CONFIG.PROVINCES.ACTIVE, options)
        .then((response) => response.json()),
    ]).then(([services, provinces]) => {
      if (controller.signal.aborted) return;
      if (
        services.status === "fulfilled" &&
        services.value.success !== false &&
        Array.isArray(services.value.data)
      ) {
        setDepartments(
          services.value.data.map((service) => ({
            ...service,
            name: service.displayName || service.name,
          })),
        );
      }
      if (
        provinces.status === "fulfilled" &&
        provinces.value.success !== false &&
        Array.isArray(provinces.value.data)
      ) {
        setProvincesWithPorts(provinces.value.data);
      }
      setLoading(false);
    });

    return () => controller.abort();
  }, []);

  const mapLinks = selectedOffice && getOfficeMapLinks(selectedOffice);
  const officeRegion = selectedOffice?.region?.trim();

  const handleInputChange = (
    event: ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
    setSubmitError("");
  };

  const onFileReject = (file: File, message: string) => {
    setFileError(`${message}: ${file.name}`);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || authLoading) return;
    const informationError = validateInformation(information);
    if (informationError) {
      setSubmitError(informationError);
      return;
    }
    if (!user && !turnstileToken) {
      setSubmitError("Please complete the security check.");
      return;
    }

    setSubmitError("");
    setIsSubmitting(true);
    try {
      await submitter.current(
        {
          serviceTypeSlug: "special-request",
          ...Object.fromEntries(
            Object.entries(information).map(([k, v]) => [k, v.trim()]),
          ),
          subject: formData.subject,
          preferredProvinceId: formData.office ? Number(formData.office) : null,
          relatedDepartmentId: formData.department
            ? Number(formData.department)
            : null,
          message: formData.message,
        },
        files,
        {
          actorId: user?.id ?? null,
          turnstileToken,
          onVerified: () => {
            setTurnstileToken("");
            setChallengeKey((n) => n + 1);
          },
        },
      );

      toast.success("Request sent", {
        description: "Our team will contact you shortly.",
      });
      setFormData(initialForm);
      setFiles([]);
      setFileError("");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not reach the server. Please try again.";
      setSubmitError(message);
      toast.error("Submission failed", { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="contact-heading">
        <div className={styles.container}>
          <div className={styles.intro}>
            <h1 id="contact-heading">Contact Seatrans</h1>
            <p>
              Reach our team for shipping, freight forwarding and logistics
              support in Vietnam.
            </p>
          </div>

          <div className={styles.heroGrid}>
            <div className={styles.heroImage}>
              <Image
                src="/services/maritime-inquiry.webp"
                alt="A cargo vessel near a port"
                fill
                priority
                sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1200px) 62vw, 830px"
              />
            </div>

            <aside className={styles.direct} aria-labelledby="hotline-heading">
              <div className={styles.hotline}>
                <h2 id="hotline-heading">
                  <IconPhone aria-hidden="true" /> 24/7 hotline
                </h2>
                <a className={styles.hotlineNumber} href="tel:+84935015679">
                  +84 93-501-5679 <IconArrowUpRight aria-hidden="true" />
                </a>
                <p>Do Duy An (Mr) · General Manager</p>
              </div>
              <div className={styles.directEmails}>
                <a href="mailto:operation@seatrans.com.vn">
                  <IconMail aria-hidden="true" />
                  <span>operation@seatrans.com.vn</span>
                  <IconArrowUpRight aria-hidden="true" />
                </a>
                <a href="mailto:seatrans.info@seatrans.com.vn">
                  <IconMail aria-hidden="true" />
                  <span>seatrans.info@seatrans.com.vn</span>
                  <IconArrowUpRight aria-hidden="true" />
                </a>
              </div>
            </aside>
          </div>

          <nav aria-label="On this page" className={styles.jumpLinks}>
            <a href="#departments">
              <span>Departments</span>
              <IconArrowDown aria-hidden="true" />
            </a>
            <a href="#offices">
              <span>Offices</span>
              <IconArrowDown aria-hidden="true" />
            </a>
            <a href="#request">
              <span>Special request</span>
              <IconArrowDown aria-hidden="true" />
            </a>
          </nav>
        </div>
      </section>

      <section
        id="departments"
        className={styles.section}
        aria-labelledby="departments-heading"
      >
        <div className={styles.container}>
          <div className={styles.sectionHeading}>
            <h2 id="departments-heading">Department contacts</h2>
            <p>Call or email the team that handles your service.</p>
          </div>
          <ul className={styles.departments}>
            {departmentContacts.map((department) => (
              <li key={department.title} className={styles.department}>
                <div>
                  <h3>{department.title}</h3>
                  <p className={styles.departmentDescription}>
                    {department.description}
                  </p>
                </div>
                <p className={styles.contactPerson}>
                  <strong>{department.manager}</strong>
                  <span>{department.role}</span>
                </p>
                <div className={styles.departmentLinks}>
                  <a href={`mailto:${department.email}`}>
                    <IconMail aria-hidden="true" />
                    <span>{department.email}</span>
                    <IconArrowUpRight aria-hidden="true" />
                  </a>
                  <a href={phoneHref(department.phone)}>
                    <IconPhone aria-hidden="true" />
                    <span>{department.phone}</span>
                    <IconArrowUpRight aria-hidden="true" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        id="offices"
        className={`${styles.section} ${styles.officeSection}`}
        aria-labelledby="offices-heading"
      >
        <div className={styles.container}>
          <div className={styles.sectionHeading}>
            <h2 id="offices-heading">Our offices</h2>
            {offices.length > 1 && (
              <div className={styles.officeSelect}>
                <Label htmlFor="contact-office">Select an office</Label>
                <select
                  id="contact-office"
                  value={selectedOffice?.id ?? ""}
                  onChange={(event) => {
                    const office = offices.find(
                      ({ id }) => String(id) === event.target.value,
                    );
                    if (office) setSelectedOffice(office);
                  }}
                >
                  {offices.map((office) => (
                    <option key={office.id} value={office.id}>
                      {office.city && office.city !== office.name
                        ? `${office.city} · ${office.name}`
                        : office.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {officesLoading ? (
            <div role="status" className={styles.officeLoading}>
              <span className="sr-only">Loading offices…</span>
              <div aria-hidden="true" />
              <div aria-hidden="true" />
            </div>
          ) : officesError ? (
            <div className={styles.officeState}>
              <p role="alert">Could not load offices.</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOfficesLoading(true);
                  setOfficesError(false);
                  setOfficesRetryKey((key) => key + 1);
                }}
              >
                Try again
              </Button>
            </div>
          ) : selectedOffice ? (
            <article className={styles.office}>
              <div className={styles.officeDetails}>
                {selectedOffice.isHeadquarter && (
                  <p className={styles.officeType}>Headquarters</p>
                )}
                <h3>{selectedOffice.city || selectedOffice.name}</h3>
                {selectedOffice.city &&
                  selectedOffice.city !== selectedOffice.name && (
                    <p className={styles.officeName}>{selectedOffice.name}</p>
                  )}

                <dl className={styles.officeContacts}>
                  {officeRegion && (
                    <div>
                      <dt>Region</dt>
                      <dd>
                        {officeRegionNames.get(officeRegion.toUpperCase()) ??
                          officeRegion}
                      </dd>
                    </div>
                  )}
                  {selectedOffice.address && (
                    <div>
                      <dt>Address</dt>
                      <dd>{selectedOffice.address}</dd>
                    </div>
                  )}
                  {selectedOffice.manager.name && (
                    <div>
                      <dt>Office contact</dt>
                      <dd>
                        {selectedOffice.manager.name}
                        {selectedOffice.manager.title && (
                          <span className={styles.officeRole}>
                            {selectedOffice.manager.title}
                          </span>
                        )}
                      </dd>
                    </div>
                  )}
                  {selectedOffice.manager.mobile && (
                    <div>
                      <dt>Phone</dt>
                      <dd>
                        <a href={phoneHref(selectedOffice.manager.mobile)}>
                          {selectedOffice.manager.mobile}
                        </a>
                      </dd>
                    </div>
                  )}
                  {selectedOffice.manager.email && (
                    <div>
                      <dt>Email</dt>
                      <dd>
                        <a href={`mailto:${selectedOffice.manager.email}`}>
                          {selectedOffice.manager.email}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
                {mapLinks?.placeUrl && (
                  <a
                    className={styles.directions}
                    href={mapLinks.placeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open in Google Maps <IconArrowUpRight aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className={styles.officeVisual}>
                {mapLinks?.embedUrl ? (
                  <iframe
                    key={selectedOffice.id}
                    src={mapLinks.embedUrl}
                    title={`${selectedOffice.name} on Google Maps`}
                    loading="lazy"
                    allowFullScreen
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                ) : (
                  <p>Map details are unavailable for this office.</p>
                )}
              </div>
            </article>
          ) : (
            <p role="status" className={styles.officeState}>
              No offices are listed right now.
            </p>
          )}
        </div>
      </section>

      <section
        id="request"
        className={`${styles.section} ${styles.requestSection}`}
        aria-labelledby="request-heading"
      >
        <div className={`${styles.container} ${styles.requestLayout}`}>
          <div className={styles.requestIntro}>
            <h2 id="request-heading">Special request</h2>
            <p>
              Tell us what you need and attach any PDFs that will help our team
              review your request.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className={styles.form}
            aria-busy={isSubmitting}
          >
            <InformationFields
              value={information}
              onChange={changeInformation}
              prefix="contact"
              disabled={isSubmitting}
            />
            {!user && !authLoading && (
              <Turnstile onToken={setTurnstileToken} resetKey={challengeKey} />
            )}

            <fieldset disabled={isSubmitting} className={styles.formFields}>
              <div>
                <Label htmlFor="subject">
                  Subject <span aria-hidden="true">*</span>
                </Label>
                <Input
                  id="subject"
                  name="subject"
                  value={formData.subject}
                  onChange={handleInputChange}
                  placeholder="Briefly describe your request"
                  required
                />
              </div>

              <div className={styles.formPair}>
                <div>
                  <Label htmlFor="office">
                    Preferred province <span>(optional)</span>
                  </Label>
                  <select
                    id="office"
                    name="office"
                    value={formData.office}
                    onChange={handleInputChange}
                    disabled={loading || !provincesWithPorts.length}
                  >
                    <option value="">
                      {loading
                        ? "Loading provinces…"
                        : provincesWithPorts.length
                          ? "Select a province"
                          : "No provinces available"}
                    </option>
                    {provincesWithPorts.map((province) => (
                      <option key={province.id} value={province.id}>
                        {province.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="department">
                    Related department <span>(optional)</span>
                  </Label>
                  <select
                    id="department"
                    name="department"
                    value={formData.department}
                    onChange={handleInputChange}
                    disabled={loading || !departments.length}
                  >
                    <option value="">
                      {loading
                        ? "Loading departments…"
                        : departments.length
                          ? "Select a department"
                          : "No departments available"}
                    </option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <Label htmlFor="message">
                  Your request <span aria-hidden="true">*</span>
                </Label>
                <Textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  placeholder="Share the details of your request"
                  rows={5}
                  required
                />
              </div>

              <FileUpload
                label="PDF attachments"
                value={files}
                onValueChange={setFiles}
                onFileReject={onFileReject}
                accept="application/pdf"
                maxFiles={10}
                maxSize={5 * 1024 * 1024}
                multiple
                disabled={isSubmitting}
              >
                <div className={styles.attachments}>
                  <FileUploadTrigger asChild onClick={() => setFileError("")}>
                    <Button
                      type="button"
                      variant="outline"
                      aria-describedby="contact-file-limits"
                    >
                      <IconPaperclip aria-hidden="true" /> Attach PDFs
                    </Button>
                  </FileUploadTrigger>
                  <p id="contact-file-limits">Up to 10 files, 5 MB each.</p>
                </div>

                {files.length > 0 && (
                  <FileUploadList className={styles.fileList}>
                    {files.map((file, index) => (
                      <FileUploadItem
                        key={`${index}-${file.name}`}
                        value={file}
                      >
                        <FileUploadItemPreview />
                        <FileUploadItemMetadata />
                        <FileUploadItemDelete asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${file.name}`}
                          >
                            <IconX aria-hidden="true" />
                          </Button>
                        </FileUploadItemDelete>
                      </FileUploadItem>
                    ))}
                  </FileUploadList>
                )}
              </FileUpload>
              {fileError && (
                <p className={styles.formError} role="alert">
                  {fileError}
                </p>
              )}
            </fieldset>

            <div className={styles.formFooter}>
              {submitError && (
                <p className={styles.formError} role="alert">
                  {submitError}
                </p>
              )}
              <Button
                type="submit"
                className={styles.submit}
                disabled={
                  isSubmitting || authLoading || (!user && !turnstileToken)
                }
              >
                {isSubmitting ? (
                  <IconLoader2
                    aria-hidden="true"
                    className="motion-safe:animate-spin"
                  />
                ) : (
                  <IconSend aria-hidden="true" />
                )}
                {isSubmitting ? "Sending…" : "Submit request"}
              </Button>
              <p>
                By submitting this form, you agree to our privacy policy and
                terms of service.
              </p>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
