(() => {
  const form = document.getElementById("contactForm");
  const alertBox = document.getElementById("contactAlert");
  const btn = document.getElementById("contactSubmitBtn");
  const spinner = document.getElementById("contactSpinner");
  const btnText = document.getElementById("contactSubmitText");
  const configMeta = document.querySelector('meta[name="emailjs-config"]');

  if (!form || !btn || !spinner || !btnText) return;

  let emailjsConfig = {};
  try {
    emailjsConfig = configMeta
      ? JSON.parse(configMeta.getAttribute("content") || "{}")
      : {};
  } catch (_) {
    emailjsConfig = {};
  }

  function isRealValue(val) {
    return Boolean(val && !String(val).startsWith("your_") && String(val).trim() !== "");
  }

  const hasSdkAndService =
    typeof window.emailjs !== "undefined" &&
    isRealValue(emailjsConfig.serviceId) &&
    isRealValue(emailjsConfig.publicKey);

  const hasOwnerTemplate =
    hasSdkAndService && isRealValue(emailjsConfig.ownerTemplateId);
  const hasAutoReplyTemplate =
    hasSdkAndService && isRealValue(emailjsConfig.autoReplyTemplateId);

  if (hasSdkAndService) {
    window.emailjs.init({ publicKey: emailjsConfig.publicKey });
  }

  let isSubmitting = false;
  // Tracks saved MongoDB enquiry + per-email delivery state so retries never duplicate records or already-sent emails.
  let pendingEnquiry = null;

  const showAlert = (msg, type) => {
    if (!alertBox) return;
    alertBox.className = `alert alert-${type}`;
    alertBox.textContent = msg;
    alertBox.classList.remove("d-none");
    alertBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const readPayload = () => ({
    name: document.getElementById("contactName").value.trim(),
    email: document.getElementById("contactEmail").value.trim(),
    category: document.getElementById("contactCategory").value.trim(),
    subject: document.getElementById("contactSubject").value.trim(),
    message: document.getElementById("contactMessage").value.trim(),
  });

  const validate = (payload) => {
    const errors = [];
    if (!payload.name || payload.name.length < 2) {
      errors.push("Please enter your name (at least 2 characters).");
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!payload.email || !emailRegex.test(payload.email)) {
      errors.push("Please enter a valid email address.");
    }
    if (!payload.category) {
      errors.push("Please select an issue category.");
    }
    if (!payload.subject || payload.subject.length < 3) {
      errors.push("Please enter a subject (at least 3 characters).");
    }
    if (!payload.message || payload.message.length < 10) {
      errors.push("Please enter a message (at least 10 characters).");
    }
    return errors;
  };

  const enquiryKey = (payload) =>
    [payload.name, payload.email, payload.category, payload.subject, payload.message].join("\u0001");

  const describeEmailError = (err) => {
    const status = err && err.status;
    const detail = (err && (err.text || err.message)) || "the email service did not accept the message";
    if (status === 401 || status === 403) {
      return "EmailJS rejected the public key (check EMAILJS_PUBLIC_KEY).";
    }
    if (status === 404) {
      return "EmailJS could not find the service or template (check EMAILJS_SERVICE_ID and template IDs).";
    }
    if (status === 400) {
      return `EmailJS rejected the request (${detail}).`;
    }
    return `Email delivery failed (${detail}).`;
  };

  const setLoading = (loading) => {
    isSubmitting = loading;
    btn.disabled = loading;
    btn.setAttribute("aria-busy", loading ? "true" : "false");
    spinner.classList.toggle("d-none", !loading);
    btnText.textContent = loading ? "Sending..." : "Send Message";
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (alertBox) alertBox.classList.add("d-none");

    const payload = readPayload();
    const errors = validate(payload);
    if (errors.length || !form.checkValidity()) {
      form.classList.add("was-validated");
      showAlert(errors[0] || "Please complete every required field before sending.", "danger");
      return;
    }

    setLoading(true);

    const time = new Date().toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    });

    try {
      const key = enquiryKey(payload);
      if (!pendingEnquiry || pendingEnquiry.key !== key) {
        const res = await fetch("/contact", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(data.message || "Could not save your enquiry. Please check your entries.");
        }
        pendingEnquiry = {
          key,
          referenceId: data.referenceId || "",
          ownerSent: false,
          autoReplySent: false,
        };
      }

      const referenceId = pendingEnquiry.referenceId;
      const ownerRecipient = emailjsConfig.ownerEmail || "rajrishabh0111@gmail.com";

      const commonParams = {
        name: payload.name,
        email: payload.email,
        subject: payload.subject,
        category: payload.category,
        message: payload.message,
        time,
        reference_id: referenceId,
      };

      const ownerParams = {
        ...commonParams,
        to_email: ownerRecipient,
        reply_to: payload.email,
      };

      const autoReplyParams = {
        ...commonParams,
        to_email: payload.email,
      };

      // Send both emails independently so one failure does not block the other
      const tasks = [];
      if (hasOwnerTemplate && !pendingEnquiry.ownerSent) {
        tasks.push(
          window.emailjs
            .send(emailjsConfig.serviceId, emailjsConfig.ownerTemplateId, ownerParams)
            .then(() => {
              pendingEnquiry.ownerSent = true;
              return { kind: "owner", ok: true };
            })
            .catch((err) => ({ kind: "owner", ok: false, err }))
        );
      }

      if (hasAutoReplyTemplate && !pendingEnquiry.autoReplySent) {
        tasks.push(
          window.emailjs
            .send(emailjsConfig.serviceId, emailjsConfig.autoReplyTemplateId, autoReplyParams)
            .then(() => {
              pendingEnquiry.autoReplySent = true;
              return { kind: "autoReply", ok: true };
            })
            .catch((err) => ({ kind: "autoReply", ok: false, err }))
        );
      }

      const results = await Promise.all(tasks);
      const failures = results.filter((r) => !r.ok);

      if (!hasOwnerTemplate || !hasAutoReplyTemplate) {
        const missing = [];
        if (!hasOwnerTemplate) missing.push("OWNER_NOTIFICATION_TEMPLATE_ID");
        if (!hasAutoReplyTemplate) missing.push("AUTO_REPLY_TEMPLATE_ID");
        showAlert(
          `Your enquiry was saved (Reference ID: #${referenceId}), but ${missing.join(" and ")} must be configured in .env before all emails can be sent.`,
          "warning"
        );
        return;
      }

      if (failures.length > 0) {
        const ownerFailed = failures.find((f) => f.kind === "owner");
        const autoFailed = failures.find((f) => f.kind === "autoReply");
        const details = [];
        if (ownerFailed) details.push(`Owner notification: ${describeEmailError(ownerFailed.err)}`);
        if (autoFailed) details.push(`Visitor auto-reply: ${describeEmailError(autoFailed.err)}`);
        showAlert(
          `Your enquiry was saved (Reference ID: #${referenceId}), but some email notifications failed (${details.join(" ")}). You can submit again to retry without creating a duplicate enquiry.`,
          "warning"
        );
        return;
      }

      pendingEnquiry = null;
      showAlert(
        `Thank you! Your enquiry has been saved (Reference ID: #${referenceId}), sent to Nestora support, and a confirmation email has been sent to ${payload.email}.`,
        "success"
      );
      form.reset();
      form.classList.remove("was-validated");
    } catch (err) {
      showAlert(err.message || "Something went wrong. Please try again.", "danger");
    } finally {
      setLoading(false);
    }
  });
})();
