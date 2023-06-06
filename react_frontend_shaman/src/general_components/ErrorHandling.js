import { Component } from 'react';
import { Modal } from 'react-bootstrap';

export default class ErrorHandling extends Component {

    render() {
        return (
            <Modal show={true} centered={true}>
                <Modal.Body style={{ textAlign: 'center' }}>{this.props.errorStateHandler(null, true)}</Modal.Body>
                <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                    <button style={{ border: 'none', borderRadius: '5px', backgroundColor: 'rgb(192, 192, 192)', color: 'black' }} onClick={() => { this.props.errorStateHandler() }}>OK</button>
                </Modal.Footer>
            </Modal>
        )
    }
}