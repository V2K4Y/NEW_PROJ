import { Component } from 'react'
import { Modal } from 'react-bootstrap'
import { ImCross } from "react-icons/im"
import MobileFormV2 from '../../../general_components/mobile/mobile_form/MobileFormV2'

class PPCFormModal extends Component {
    constructor(props) {
        super(props)
        this.state = {
            show_form_modal: true
        }
    }

    render() {
        return (
            <>
                <Modal show={this.state.show_form_modal} fullscreen={true} style={{ marginTop: '3.5em', height: '83%' }}>
                    <Modal.Header style={{ justifyContent: 'unset', border: 'none' }}>
                        <div className='w-100'>
                            <ImCross style={{ float: 'right' }} onClick={() => this.props.formToggle() } />
                        </div>
                    </Modal.Header>
                    <Modal.Body style={{ padding: "0", overflowX: 'hidden' }}>
                        <MobileFormV2 />
                    </Modal.Body>
                </Modal>
            </>
        )
    }
}

export default PPCFormModal