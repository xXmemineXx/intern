import Button from '@/components/buttons and fields/button'

export default function User() {

	return (
		<div className="content">
			<p> user </p>
			<Button shown="request account deletion"/>
			<Button shown="request profile review"/>
		</div>
	)
}