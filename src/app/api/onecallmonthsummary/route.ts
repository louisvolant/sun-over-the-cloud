// src/app/api/onecallmonthsummary/route.ts
import { fetchMonthSummary } from '@/services/oneCallService';
import { MONTH_SUMMARY_CACHE_CONTROL } from '@/lib/constants';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = searchParams.get('lat');
  const lon = searchParams.get('lon');
  const year = searchParams.get('year');
  const month = searchParams.get('month');

  if (!lat || !lon || !year || !month) {
    return Response.json({ error: 'Latitude, Longitude, Year, and Month parameters are required' }, { status: 400 });
  }

  const result = await fetchMonthSummary(parseFloat(lat), parseFloat(lon), parseInt(year), parseInt(month));
  if (result.success) {
    return Response.json(result.data, {
      headers: {
        'Cache-Control': MONTH_SUMMARY_CACHE_CONTROL,
      },
    });
  } else {
    console.error('API Error /api/onecallmonthsummary:', result.error);
    return Response.json({ error: 'Failed to fetch monthly weather data' }, { status: 500 });
  }
}
