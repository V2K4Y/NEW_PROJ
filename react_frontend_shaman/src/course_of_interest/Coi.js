import { Component, createRef } from 'react';
import styles from './Coi.module.css';
import { Card, Modal, Button } from 'react-bootstrap';
import { egAPICall, BASE_URL } from '../Constant';
import { Loader } from '../general_components/loader/Loader';
import AddMoreExamsScreen1 from '../add_more_exams1/AddMoreExamsScreen1'
import L2Page from '../l2_page/L2Page';

export class Coi extends Component {
    constructor(props) {
        super(props)

        this.state = {
            myprofile_data: [],
            show: false,
            api_call_data_loading: false,
        }
        this.ref_add_more_exam_page1 = createRef();
        this.ref_l2_page = createRef();
    }

    openAddMoreExamsPage() {
        this.ref_add_more_exam_page1.current.toggleModal();
    }

    openl2page(l2_id, l2_name) {
        this.ref_l2_page.current.toggleModal(l2_id, l2_name);
    }

    toggleModal() {
        this.setState({ show: !this.state.show });
        if (!this.state.show) {
            this.setState({ api_call_data_loading: true });
            let url = "/api/v2/userprofile?action=myaccount";
            let callback = (eg_this, resp) => {
                eg_this.setState({
                    myprofile_data: resp.result.data.coi,
                    api_call_data_loading: false
                });
            }
            egAPICall(url, callback, this);
        }
    }

    render() {
        return (
            <div className="row">
                {this.state.api_call_data_loading ? <Loader /> : null}
                <div className="col-12">
                    <Modal show={this.state.show} fullscreen={true} onHide={() => this.toggleModal}>
                        <Modal.Header className={styles.coi_modal_header} closeButton onClick={() => this.toggleModal()}>Course of Interest</Modal.Header>
                        <Modal.Body className={styles.modal_margin_bottom}>
                            {this.state.myprofile_data.map((data, idx) => {
                                return (
                                    <Card className={styles.coi_data_cards} onClick={() => this.openl2page(data[0], data[1])} key={`coi_${idx}`}>
                                        <Card.Body>
                                            <div className="row">
                                                <div className={`col-2 ${styles.coi_data_cards_img_container}`}>
                                                    <img className={`text-center ${styles.coi_data_cards_img}`} loading='lazy' src={`${BASE_URL}${data[3]}`} alt='img'></img>
                                                </div>
                                                <div className="col-10 d-flex align-items-center">
                                                    <div className={styles.coi_data_cards_examname}>{data[1]}</div>
                                                </div>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                );
                            })}
                        </Modal.Body>
                        <div className={styles.add_more_exams_button_bottom_nav}>
                            <Button className={styles.add_more_exams_button} onClick={() => this.openAddMoreExamsPage()} >+ Add more exam</Button>
                        </div>
                    </Modal>
                    <AddMoreExamsScreen1 ref={this.ref_add_more_exam_page1}></AddMoreExamsScreen1>
                    <L2Page ref={this.ref_l2_page} preventautoload={true} />
                </div>
            </div>
        )
    }
}


export default Coi










