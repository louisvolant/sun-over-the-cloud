// src/app/api/favorites/route.ts
import { getSessionUser } from '@/lib/session';
import { listFavorites } from '@/lib/data';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const favorites = await listFavorites(user.id);
    return Response.json(favorites);
  } catch (err: unknown) {
    console.error('Error fetching favorites:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}
