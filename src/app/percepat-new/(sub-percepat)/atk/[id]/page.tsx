import DetailInventoryItem from '@/components/percepat-new/detail/DetailInventoryItem';

export const metadata = {
    title: 'Informasi Detail ATK',
    description: 'Detail informasi dan sisa stok ATK BBPOM di Mataram',
};

export default function DetailAtkPage() {
    return <DetailInventoryItem category="atk" />;
}
