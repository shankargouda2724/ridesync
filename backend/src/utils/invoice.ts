import PDFDocument from 'pdfkit';
import { Booking, Driver, User, Vehicle } from '@prisma/client';

type BookingInvoiceData = Booking & {
  user: Pick<User, 'name' | 'email' | 'phone'>;
  driver?: (Driver & {
    user: Pick<User, 'name' | 'phone'>;
    vehicles: Vehicle[];
  }) | null;
};

/**
 * Streams a structured RideSync PDF invoice to a Buffer.
 */
export function generateInvoicePdf(booking: BookingInvoiceData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.rect(0, 0, doc.page.width, 96).fill('#0F172A');
    doc.fillColor('#FFFFFF').fontSize(24).font('Helvetica-Bold').text('RideSync', 48, 28);
    doc
      .fillColor('#94A3B8')
      .fontSize(10)
      .font('Helvetica')
      .text('One Search. Every Ride. Best Price.', 48, 56);
    doc
      .fillColor('#10B981')
      .fontSize(11)
      .font('Helvetica-Bold')
      .text(booking.isDemo ? 'DEMO RECEIPT / SIMULATED TRIP' : 'TAX INVOICE', 360, 36, {
        align: 'right',
      });

    doc.fillColor('#0F172A').moveDown(3);
    const topY = 120;
    doc.fontSize(11).font('Helvetica-Bold').text(`Booking ID: ${booking.bookingCode}`, 48, topY);
    doc
      .fontSize(10)
      .font('Helvetica')
      .text(`Date: ${new Date(booking.createdAt).toLocaleString('en-IN')}`, 48, topY + 18)
      .text(`Provider: ${booking.providerCode.replace('_', ' ')} (${booking.vehicleName})`, 48, topY + 34)
      .text(`Status: ${booking.status}`, 48, topY + 50);

    doc
      .font('Helvetica-Bold')
      .text('Passenger Details', 330, topY)
      .font('Helvetica')
      .text(booking.user.name, 330, topY + 18)
      .text(booking.user.email, 330, topY + 34)
      .text(`Payment: ${booking.paymentMethod} (${booking.paymentStatus})`, 330, topY + 50);

    // Route box
    const routeY = 205;
    doc.roundedRect(48, routeY, doc.page.width - 96, 86, 8).stroke('#CBD5E1');
    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#2563EB')
      .text('PICKUP', 64, routeY + 14)
      .fillColor('#0F172A')
      .font('Helvetica')
      .text(booking.pickupAddress, 130, routeY + 14, { width: 390 });

    doc
      .font('Helvetica-Bold')
      .fillColor('#10B981')
      .text('DROP-OFF', 64, routeY + 46)
      .fillColor('#0F172A')
      .font('Helvetica')
      .text(booking.dropAddress, 130, routeY + 46, { width: 390 });

    // Fare breakdown
    const tableY = 315;
    doc.font('Helvetica-Bold').fontSize(12).text('Fare Breakdown (INR)', 48, tableY);
    const items: Array<[string, number]> = [
      ['Base Fare', booking.baseFare],
      [`Distance Charge (${booking.distanceKm.toFixed(1)} km)`, booking.distanceCharge],
      [`Time Charge (~${booking.estimatedDurationMins} mins)`, booking.timeCharge],
      ['Surge Charge', booking.surgeCharge],
      ['Taxes & Platform Fees', booking.taxesAndFees],
      ['Promo Discount', -booking.discountAmount],
    ];

    let y = tableY + 26;
    doc.font('Helvetica').fontSize(10);
    for (const [label, amount] of items) {
      doc.fillColor('#334155').text(label, 48, y);
      doc
        .fillColor(amount < 0 ? '#10B981' : '#0F172A')
        .text(`${amount < 0 ? '-' : ''}INR ${Math.abs(amount).toFixed(2)}`, 400, y, {
          align: 'right',
        });
      y += 22;
    }

    doc.moveTo(48, y + 4).lineTo(doc.page.width - 48, y + 4).stroke('#CBD5E1');
    y += 16;
    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor('#0F172A')
      .text('Total Fare', 48, y)
      .text(`INR ${booking.finalFare.toFixed(2)}`, 400, y, { align: 'right' });

    if (booking.estimatedSavings > 0) {
      y += 24;
      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor('#10B981')
        .text(
          `Estimated savings compared to highest equivalent ride: INR ${booking.estimatedSavings.toFixed(2)}`,
          48,
          y
        );
    }

    if (booking.driver) {
      const veh = booking.driver.vehicles[0];
      y += 38;
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor('#0F172A')
        .text('Assigned RideSync Demo Driver', 48, y)
        .font('Helvetica')
        .text(
          `${booking.driver.user.name} | Rating: ${booking.driver.rating.toFixed(1)} | ${
            veh ? `${veh.make} ${veh.model} (${veh.registrationNumber})` : 'Verified Partner Vehicle'
          }`,
          48,
          y + 16
        );
    }

    doc
      .fontSize(8.5)
      .fillColor('#64748B')
      .text(
        'Note: Simulated demo data is clearly marked. External provider fares and deep links remain governed by their respective platforms.',
        48,
        doc.page.height - 64,
        { align: 'center', width: doc.page.width - 96 }
      );

    doc.end();
  });
}
