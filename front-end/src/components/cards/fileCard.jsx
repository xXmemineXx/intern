import '@/styles/component style/cards.css'

export function FileCard({object, isVertical, callback}) {
	return (
		<div className="card CC" 
			 onClick={() => callback?.(object)}>
			<p> a file </p>
		</div>
	)
}