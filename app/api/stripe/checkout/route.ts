import { eq } from 'drizzle-orm';
import { db } from '@/lib/db/drizzle';
import { users, teamMembers, activityLogs, ActivityType } from '@/lib/db/schema';
import { setSession } from '@/lib/auth/session';
import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/payments/stripe';
import { markTeamPurchased } from '@/lib/db/queries';
import Stripe from 'stripe';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const sessionId = searchParams.get('session_id');

  if (!sessionId) {
    return NextResponse.redirect(new URL('/pricing', request.url));
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['customer', 'line_items.data.price.product']
    });

    if (!session.customer || typeof session.customer === 'string') {
      throw new Error('Invalid customer data from Stripe.');
    }

    const customerId = session.customer.id;

    const lineItem = session.line_items?.data[0];
    const product = lineItem?.price?.product as Stripe.Product | undefined;

    if (!product) {
      throw new Error('No product found for this checkout session.');
    }

    const userId = session.client_reference_id;
    if (!userId) {
      throw new Error("No user ID found in session's client_reference_id.");
    }

    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, Number(userId)))
      .limit(1);

    if (user.length === 0) {
      throw new Error('User not found in database.');
    }

    const userTeam = await db
      .select({
        teamId: teamMembers.teamId
      })
      .from(teamMembers)
      .where(eq(teamMembers.userId, user[0].id))
      .limit(1);

    if (userTeam.length === 0) {
      throw new Error('User is not associated with any team.');
    }

    await markTeamPurchased(userTeam[0].teamId, {
      stripeCustomerId: customerId,
      stripeProductId: product.id,
      planName: product.name
    });

    await db.insert(activityLogs).values({
      teamId: userTeam[0].teamId,
      userId: user[0].id,
      action: ActivityType.PURCHASE_LICENSE
    });

    await setSession(user[0]);
    return NextResponse.redirect(new URL('/dashboard', request.url));
  } catch (error) {
    console.error('Error handling successful checkout:', error);
    return NextResponse.redirect(new URL('/error', request.url));
  }
}
