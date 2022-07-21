import { Component } from 'react';
import styles from './HeaderL2.module.css';
import { Container, Modal, Navbar, Button } from 'react-bootstrap';
import { RiArrowDownSLine } from "react-icons/ri";
import Coi from '../course_of_interest/Coi';


export class HeaderL2 extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show: false,
        }
    }

    handleModal() {
        this.setState({ show: !this.state.show });
    }


    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Navbar>
                        <Container>
                            <Navbar.Brand>Header<RiArrowDownSLine onClick={() => this.handleModal()}></RiArrowDownSLine></Navbar.Brand>
                        </Container>
                    </Navbar>
                    <Modal show={this.state.show} fullscreen={true} onHide={() => this.handleModal}>
                        <Modal.Header className={styles.coi_modal_header} closeButton onClick={() => this.handleModal()}>Course of Interest</Modal.Header>
                        <Modal.Body className={styles.modal_margin_bottom}>
                            <Coi />
                        </Modal.Body>
                        <div className={styles.add_more_exams_button_bottom_nav}>
                            <Button className={styles.add_more_exams_button}>+ Add more exam</Button>
                        </div>
                    </Modal>
                </div>
            </div>
        )
    }
}

export default HeaderL2


