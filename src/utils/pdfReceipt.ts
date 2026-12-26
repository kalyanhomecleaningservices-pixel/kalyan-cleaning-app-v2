import { jsPDF } from 'jspdf';
import { BUSINESS } from '../data/services';
import type { Booking } from '../types';
import { formatDateDisplay, getTodayISO } from './helpers';

async function loadLogoAsDataUrl(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 256;
        canvas.height = img.naturalHeight || 256;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function downloadOfficialReceiptPdf(booking: Booking): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const receiptNo = booking.receiptNo || '#KHCS-1042';
  const receiptDate = formatDateDisplay(booking.paidAt || getTodayISO());
  const agentName = booking.agentName || `${BUSINESS.proprietor} Team`;
  const paidNum = Number(booking.paidAmount || 0);
  const formattedTotal = paidNum.toLocaleString('en-IN');

  // Top black letterhead band
  doc.setFillColor(15, 15, 15);
  doc.rect(margin, 14, contentWidth, 46, 'F');

  // Optional embedded logo in crisp white box
  const logoData = await loadLogoAsDataUrl(BUSINESS.logoPath);
  let textStartX = margin + 8;
  if (logoData) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin + 7, 20, 22, 22, 2, 2, 'F');
    doc.addImage(logoData, 'JPEG', margin + 8, 21, 20, 20);
    textStartX = margin + 34;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(BUSINESS.name.toUpperCase(), textStartX, 26);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(220, 220, 220);
  doc.text(BUSINESS.tagline, textStartX, 31.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`Proprietor / Founder: ${BUSINESS.proprietor}`, textStartX, 37);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(220, 220, 220);
  doc.text(`Govt. Registered MSME: ${BUSINESS.udyam}`, textStartX, 41.5);

  // Right receipt tag inside header
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(180, 180, 180);
  doc.text('OFFICIAL RECEIPT', pageWidth - margin - 7, 25, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(receiptNo, pageWidth - margin - 7, 31, { align: 'right' });

  // Header divider + contact line
  doc.setDrawColor(70, 70, 70);
  doc.setLineWidth(0.3);
  doc.line(margin + 7, 46, pageWidth - margin - 7, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  doc.setTextColor(215, 215, 215);
  const addrLines = doc.splitTextToSize(BUSINESS.fullAddress, 98);
  doc.text(addrLines, margin + 7, 51);
  doc.text(`Phone / WhatsApp: ${BUSINESS.phoneReceiptDisplay}`, pageWidth - margin - 7, 51, {
    align: 'right',
  });
  doc.text(`Email: ${BUSINESS.email}  |  ${BUSINESS.instagramHandle}`, pageWidth - margin - 7, 55.2, {
    align: 'right',
  });

  // Outer card border around body
  let y = 60;
  doc.setDrawColor(212, 212, 212);
  doc.setLineWidth(0.35);
  doc.rect(margin, y, contentWidth, 180);

  // Metadata grid (4 columns)
  y += 10;
  const cols = [
    { label: 'Receipt No.', value: receiptNo },
    { label: 'Date', value: receiptDate },
    { label: 'Time Slot', value: booking.timeSlot || '—' },
    { label: 'Assigned Agent', value: agentName },
  ];
  const colW = (contentWidth - 14) / 4;
  cols.forEach((col, i) => {
    const cx = margin + 7 + i * colW;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(115, 115, 115);
    doc.text(col.label, cx, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 15, 15);
    const val = doc.splitTextToSize(col.value, colW - 2);
    doc.text(val[0] || col.value, cx, y + 5.2);
  });

  y += 11;
  doc.setDrawColor(230, 230, 230);
  doc.line(margin + 7, y, pageWidth - margin - 7, y);

  // Customer Billing Block
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(115, 115, 115);
  doc.text('BILLED TO', margin + 7, y);

  y += 5.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 15, 15);
  doc.text(booking.customerName, margin + 7, y);

  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(64, 64, 64);
  doc.text(`Phone / WhatsApp: +91 ${booking.phone}`, margin + 7, y);

  y += 4.8;
  const custAddr = doc.splitTextToSize(booking.address || 'Ahmedabad, Gujarat', contentWidth - 14);
  doc.setFontSize(9);
  doc.text(custAddr, margin + 7, y);
  y += custAddr.length * 4.5 + 7;

  // Invoice Table Header
  doc.setFillColor(245, 245, 245);
  doc.setDrawColor(215, 215, 215);
  doc.rect(margin + 7, y, contentWidth - 14, 9, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(64, 64, 64);
  doc.text('Description', margin + 11, y + 6);
  doc.text('Amount', pageWidth - margin - 11, y + 6, { align: 'right' });

  // Row 1: Completed Service
  y += 9;
  doc.rect(margin + 7, y, contentWidth - 14, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 15, 15);
  doc.text(booking.service, margin + 11, y + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(115, 115, 115);
  doc.text('Completed Service', margin + 11, y + 11.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 15, 15);
  doc.text(`Rs. ${formattedTotal}`, pageWidth - margin - 11, y + 8.5, {
    align: 'right',
  });

  // Row 2: Free 3-Seater Sofa Shampooing
  y += 15;
  doc.setFillColor(250, 250, 250);
  doc.rect(margin + 7, y, contentWidth - 14, 11, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(38, 38, 38);
  doc.text('Complimentary 3-Seater Sofa Shampooing', margin + 11, y + 7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(4, 120, 87);
  doc.text('FREE (Rs. 0)', pageWidth - margin - 11, y + 7, { align: 'right' });

  // Total Paid Band
  y += 11;
  doc.setFillColor(15, 15, 15);
  doc.rect(margin + 7, y, contentWidth - 14, 13, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text('Total Paid Amount', margin + 11, y + 8.2);
  doc.setFontSize(12);
  doc.text(`Rs. ${formattedTotal}`, pageWidth - margin - 11, y + 8.4, {
    align: 'right',
  });

  // Payment Mode Bar (+ Verified 12-Digit UTR Number when present)
  y += 20;
  const hasUtr = Boolean(booking.utrNumber);
  doc.setFillColor(245, 245, 245);
  doc.setDrawColor(220, 220, 220);
  doc.roundedRect(margin + 7, y, contentWidth - 14, hasUtr ? 16 : 11, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 15, 15);
  doc.text(
    booking.paymentMethod === 'cash'
      ? 'Payment Mode: Cash Collected by Expert'
      : `Payment Mode: UPI / PhonePe (${BUSINESS.upiId})`,
    margin + 11,
    y + 6.8
  );
  doc.text('Status: Settled', pageWidth - margin - 11, y + 6.8, { align: 'right' });
  if (hasUtr) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(4, 120, 87);
    doc.text(`UPI Ref / UTR Number: ${booking.utrNumber}`, margin + 11, y + 12.2);
    doc.text('Verified', pageWidth - margin - 11, y + 12.2, { align: 'right' });
  }

  // Green PAID IN FULL Stamp + Authorized Signatory Footer
  y += hasUtr ? 26 : 22;
  doc.setDrawColor(4, 120, 87);
  doc.setLineWidth(0.9);
  doc.roundedRect(margin + 9, y, 42, 13, 1.5, 1.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(4, 120, 87);
  doc.text('PAID IN FULL', margin + 30, y + 8.3, { align: 'center' });

  // Authorized Signatory block
  doc.setDrawColor(140, 140, 140);
  doc.setLineWidth(0.35);
  doc.line(pageWidth - margin - 72, y + 6, pageWidth - margin - 7, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 15, 15);
  doc.text(`Authorized Signatory: ${BUSINESS.proprietor}`, pageWidth - margin - 7, y + 10.8, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text(`(${BUSINESS.name})`, pageWidth - margin - 7, y + 15, {
    align: 'right',
  });

  // 7-Day Free Touch-Up & Re-Clean Guarantee Strip
  const guaranteeY = 224;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin + 7, guaranteeY, contentWidth - 14, 10, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(6, 95, 70);
  doc.text(
    'VERIFIED: 7-Day Free Touch-Up & Re-Clean Guarantee',
    pageWidth / 2,
    guaranteeY + 6.4,
    { align: 'center' }
  );

  // Thank you + Google Review link below box
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 100, 100);
  doc.text(
    `Thank you for choosing ${BUSINESS.name}, Ahmedabad!`,
    pageWidth / 2,
    251,
    { align: 'center' }
  );
  doc.setTextColor(15, 15, 15);
  doc.text(
    `Rate us on Google: ${BUSINESS.googleReviewUrl}`,
    pageWidth / 2,
    256,
    { align: 'center' }
  );

  doc.save('Kalyan_Cleaning_Receipt.pdf');
}
