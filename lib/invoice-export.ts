import html2canvas from "html2canvas";
import jsPDF from "jspdf";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Renders an invoice DOM element to a single-page A4 PDF and triggers download.
 */
export async function generateInvoicePdf(
  targetElement: HTMLElement,
  fileName: string
): Promise<void> {
  if (typeof document !== "undefined" && "fonts" in document) {
    await document.fonts.ready;
  }

  const canvas = await html2canvas(targetElement, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    scrollX: 0,
    scrollY: 0,
    windowWidth: Math.max(targetElement.scrollWidth, 900),
    onclone: (clonedDoc, clonedElement) => {
      const style = clonedDoc.createElement("style");
      style.textContent = `
        img[src^="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP"] {
          display: inline !important;
          vertical-align: baseline !important;
        }
      `;
      clonedDoc.head.appendChild(style);

      // Reset offscreen portal positioning in the clone so capture starts cleanly at (0, 0)
      const parent = clonedElement.parentElement;
      if (parent && getComputedStyle(parent).position === "fixed") {
        parent.style.left = "0px";
        parent.style.top = "0px";
      }

      clonedElement.style.textAlign = "left";
      clonedElement.style.whiteSpace = "normal";
      clonedElement.style.margin = "0";
    },
  });

  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF("p", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  const imgWidth = pageWidth;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  if (imgHeight <= pageHeight) {
    pdf.addImage(imgData, "PNG", 0, 0, imgWidth, imgHeight);
  } else {
    const scale = pageHeight / imgHeight;
    const fittedWidth = imgWidth * scale;
    const xOffset = (pageWidth - fittedWidth) / 2;
    pdf.addImage(imgData, "PNG", xOffset, 0, fittedWidth, pageHeight);
  }

  pdf.save(fileName);
}

/**
 * Opens an isolated print window for the invoice element with explicit A4 print styles.
 */
export function printInvoiceElement(
  targetElement: HTMLElement,
  title: string
): void {
  const printContent = targetElement.innerHTML;
  const printWindow = window.open("", "_blank");
  if (!printWindow) return;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 0;
          }
          html, body {
            margin: 0;
            padding: 0;
            width: 210mm;
            background: #ffffff;
            color: #000000;
            text-align: left;
            white-space: normal;
            font-family: Arial, 'Helvetica Neue', Helvetica, sans-serif;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            box-sizing: border-box;
          }
          @media print {
            html, body {
              width: 210mm;
              height: auto;
            }
            .invoice-page {
              min-height: 296mm !important;
            }
          }
        </style>
      </head>
      <body>
        ${printContent}
        <script>
          (function() {
            var printed = false;
            function triggerPrint() {
              if (printed) return;
              printed = true;
              window.focus();
              window.print();
            }
            window.onafterprint = function() {
              window.close();
            };
            if (document.readyState === "complete") {
              setTimeout(triggerPrint, 50);
            } else {
              window.addEventListener("load", function() {
                setTimeout(triggerPrint, 50);
              });
            }
          })();
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
