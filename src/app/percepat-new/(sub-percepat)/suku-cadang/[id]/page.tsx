import DetailInventoryItem from '@/components/percepat-new/detail/DetailInventoryItem';

export const metadata = {
    title: 'Informasi Detail Suku Cadang',
    description: 'Detail informasi dan sisa stok Suku Cadang BBPOM di Mataram',
};

export default function DetailSukuCadangPage() {
    return <DetailInventoryItem category="suku-cadang" />;
}
