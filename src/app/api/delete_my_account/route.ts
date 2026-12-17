// src/app/api/delete_my_account/route.ts
import { getSessionUser, clearSession } from '@/lib/session';
import { deleteFavoritesForUser, deleteUser } from '@/lib/data';
import { assertSameOrigin } from '@/lib/origin';

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  const user = await getSessionUser();
  if (!user) {
    return Response.json({ success: false, error: 'Unauthorized - Please log in first' }, { status: 401 });
  }

  try {
    await deleteFavoritesForUser(user.id);
    await deleteUser(user.id);
    await clearSession();

    return Response.json({
      success: true,
      message: 'Account and all associated data successfully deleted',
    });
  } catch (err: unknown) {
    console.error('Account deletion failed:', err);
    return Response.json({ success: false, error: 'Failed to delete account' }, { status: 500 });
  }
}
