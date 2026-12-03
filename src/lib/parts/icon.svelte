<script lang="ts" module>
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import ArrowRight from 'phosphor-svelte/lib/ArrowRight';
	import ArrowUp from 'phosphor-svelte/lib/ArrowUp';
	import ArrowCounterClockwise from 'phosphor-svelte/lib/ArrowCounterClockwise';
	import Bell from 'phosphor-svelte/lib/Bell';
	import BookOpen from 'phosphor-svelte/lib/BookOpen';
	import CalendarBlank from 'phosphor-svelte/lib/CalendarBlank';
	import Camera from 'phosphor-svelte/lib/Camera';
	import CaretDown from 'phosphor-svelte/lib/CaretDown';
	import CaretLeft from 'phosphor-svelte/lib/CaretLeft';
	import CaretRight from 'phosphor-svelte/lib/CaretRight';
	import ChartBar from 'phosphor-svelte/lib/ChartBar';
	import ChatCircle from 'phosphor-svelte/lib/ChatCircle';
	import Check from 'phosphor-svelte/lib/Check';
	import Clock from 'phosphor-svelte/lib/Clock';
	import CloudSlash from 'phosphor-svelte/lib/CloudSlash';
	import Copy from 'phosphor-svelte/lib/Copy';
	import CreditCard from 'phosphor-svelte/lib/CreditCard';
	import DotsThree from 'phosphor-svelte/lib/DotsThree';
	import DownloadSimple from 'phosphor-svelte/lib/DownloadSimple';
	import EnvelopeSimple from 'phosphor-svelte/lib/EnvelopeSimple';
	import FileText from 'phosphor-svelte/lib/FileText';
	import Folder from 'phosphor-svelte/lib/Folder';
	import Gear from 'phosphor-svelte/lib/Gear';
	import Heart from 'phosphor-svelte/lib/Heart';
	import House from 'phosphor-svelte/lib/House';
	import Image from 'phosphor-svelte/lib/Image';
	import Link from 'phosphor-svelte/lib/Link';
	import ListBullets from 'phosphor-svelte/lib/ListBullets';
	import Lock from 'phosphor-svelte/lib/Lock';
	import MagnifyingGlass from 'phosphor-svelte/lib/MagnifyingGlass';
	import MapPin from 'phosphor-svelte/lib/MapPin';
	import Microphone from 'phosphor-svelte/lib/Microphone';
	import Minus from 'phosphor-svelte/lib/Minus';
	import NotePencil from 'phosphor-svelte/lib/NotePencil';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import Phone from 'phosphor-svelte/lib/Phone';
	import Plus from 'phosphor-svelte/lib/Plus';
	import Question from 'phosphor-svelte/lib/Question';
	import ShareNetwork from 'phosphor-svelte/lib/ShareNetwork';
	import Sliders from 'phosphor-svelte/lib/SlidersHorizontal';
	import Star from 'phosphor-svelte/lib/Star';
	import Tag from 'phosphor-svelte/lib/Tag';
	import Trash from 'phosphor-svelte/lib/Trash';
	import UploadSimple from 'phosphor-svelte/lib/UploadSimple';
	import User from 'phosphor-svelte/lib/User';
	import Users from 'phosphor-svelte/lib/Users';
	import Warning from 'phosphor-svelte/lib/Warning';
	import X from 'phosphor-svelte/lib/X';
	import type { IconName } from '../core/icons.js';

	const PICTURES: Record<IconName, typeof Bell> = {
		'arrow-left': ArrowLeft,
		'arrow-right': ArrowRight,
		'arrow-up': ArrowUp,
		bell: Bell,
		book: BookOpen,
		calendar: CalendarBlank,
		camera: Camera,
		'caret-down': CaretDown,
		'caret-left': CaretLeft,
		'caret-right': CaretRight,
		chart: ChartBar,
		chat: ChatCircle,
		check: Check,
		clock: Clock,
		'cloud-slash': CloudSlash,
		copy: Copy,
		'credit-card': CreditCard,
		download: DownloadSimple,
		envelope: EnvelopeSimple,
		file: FileText,
		folder: Folder,
		gear: Gear,
		heart: Heart,
		house: House,
		image: Image,
		link: Link,
		list: ListBullets,
		lock: Lock,
		'map-pin': MapPin,
		microphone: Microphone,
		minus: Minus,
		more: DotsThree,
		note: NotePencil,
		pencil: PencilSimple,
		phone: Phone,
		plus: Plus,
		question: Question,
		search: MagnifyingGlass,
		share: ShareNetwork,
		sliders: Sliders,
		star: Star,
		tag: Tag,
		trash: Trash,
		undo: ArrowCounterClockwise,
		upload: UploadSimple,
		user: User,
		users: Users,
		warning: Warning,
		x: X
	};
</script>

<script lang="ts">
	/** An icon by its plain name, in the size of a screen's unit. Nothing for a name there isn't. */
	let { name, size = 16 }: { name: string; size?: number } = $props();

	const Picture = $derived(PICTURES[name as IconName]);
</script>

{#if Picture}<Picture {size} aria-hidden="true" style="flex:none" />{/if}
