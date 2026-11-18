export function Card({object, key}) {

	return (
		<div key={key}>
			<p>i am a user card</p>
			<p> {object.id} </p>
			<p> {object.name} </p>
			<p> {object.firstname} </p>
			<p> {object.regime} </p>
			<p> {object.role} </p>
			<p> {object.poste} </p>
		</div>
	)
}