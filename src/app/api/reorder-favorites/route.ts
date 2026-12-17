// src/app/api/reorder-favorites/route.ts
import { getSessionUser } from '@/lib/session';
import { reorderFavorites } from '@/lib/data';
import { assertSameOrigin } from '@/lib/origin';

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) return originError;

  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { orderedFavoriteIds } = await request.json();

    if (!Array.isArray(orderedFavoriteIds) || orderedFavoriteIds.some((id) => typeof id !== 'string')) {
      return Response.json(
        { error: 'Invalid input: orderedFavoriteIds must be an array of strings' },
        { status: 400 }
      );
    }

    await reorderFavorites(user.id, orderedFavoriteIds);

    return Response.json({ message: 'Favorites reordered successfully' });
  } catch (err: unknown) {
    console.error('Error reordering favorites:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
