import { Modal } from 'react-bootstrap';

const ErrorHandling = ({ errorStateHandler }) => {

    return (
        <Modal show={true} centered={true}>
            <Modal.Body style={{ textAlign: 'center' }}>{errorStateHandler(null, true)}</Modal.Body>
            <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                <button style={{ border: 'none', borderRadius: '5px', backgroundColor: 'rgb(192, 192, 192)', color: 'black' }} onClick={() => { errorStateHandler() }}>OK</button>
            </Modal.Footer>
        </Modal>
    )

}

export default ErrorHandling;