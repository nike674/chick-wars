import ComingSoon from "@/components/ComingSoon";
import { getT } from "@/i18n/server";

export default async function Page() {
  const { t } = await getT();
  return <ComingSoon title={t.nav.orders} />;
}
