import { Component, createRef } from 'react';
import './AddMoreExamsScreen2.css';
import { Modal, Accordion, Card } from 'react-bootstrap';
import { egAPICall, BASE_URL } from '../Constant';
import { Loader } from '../general_components/loader/Loader';
import { MdArrowBackIosNew } from "react-icons/md";
import L2Page from '../l2_page/L2Page';

export class AddMoreExamsScreen2 extends Component {
    constructor(props) {
        super(props)

        this.state = {
            l1_name: null,
            l1_ds_array: [],
            all_exams_data: [],
            showModalL1: false,
            api_call_data_loading: false
        }
        this.ref_l2_page = createRef();
    }

    toggleModal(l1_name = null, l1_data_get_url = null) {
        this.setState({ showModalL1: !this.state.showModalL1 });

        if (!this.state.show && l1_name !== null) {
            this.setState({
                api_call_data_loading: true,
                l1_name: l1_name
            });
            let callback = (eg_this, resp) => {
                eg_this.setState({
                    api_call_data_loading: true,
                    l1_ds_array: resp.result.data
                });
            }
            egAPICall(l1_data_get_url, callback, this);
        }

    }

    async openl2page(l2_id, l2_name) {
        // Update user's COI by sending the selection data to server
        let opt_req_parameters = {
            data: JSON.stringify({'coi': l2_id}),
            method: 'POST'
        }
        let url = '/api/v2/get_update_coi?action=append_coi';
        await egAPICall(url, null, null, opt_req_parameters);
        // Open L2 page by passing the selection data
        this.ref_l2_page.current.toggleModal(l2_id, l2_name);
    }

    getL2DetailsFromL1Id(l1_index) {
        if (this.state.l1_ds_array[l1_index].L2.length === 0) {
            let url = `/api/v1/ecatalog/L2/${this.state.l1_ds_array[l1_index].id}`;
            this.setState({ api_call_data_loading: true });
            let callback = (eg_this, resp) => {
                let temp_l1_ds = eg_this.state.l1_ds_array;
                temp_l1_ds[l1_index].L2 = resp.result.data;
                eg_this.setState({
                    l1_ds_array: temp_l1_ds,
                    api_call_data_loading: false
                })
            }
            egAPICall(url, callback, this);
        }
    }

    render() {
        return (
            <div className="row">
                {this.state.api_call_data_loading ? <Loader /> : null}
                <div className="col-12">
                    <Modal show={this.state.showModalL1} fullscreen={true} onHide={() => this.toggleModal}>
                        <Modal.Header className="l1_modal_header"><MdArrowBackIosNew className="back_arrow_l1" onClick={() => this.toggleModal()}></MdArrowBackIosNew>{this.state.l1_name}</Modal.Header>
                        <Modal.Body className="l1_modal_body">
                            <Accordion>
                                {this.state.l1_ds_array.map((data_l1, idx_l1) => {
                                    return (
                                        <Accordion.Item className="details_pannel" eventKey={`${idx_l1}`} key={`l1_exams${idx_l1}`}>
                                            <Accordion.Header onClick={() => this.getL2DetailsFromL1Id(idx_l1)} className="l1_cards"  >{data_l1.name}</Accordion.Header>
                                            <Accordion.Body className="pannel_body">
                                                {this.state.l1_ds_array[idx_l1].L2.map((data_l2, idx_l2) => {
                                                    return (
                                                        <Card className="l2_data_cards" onClick={() => this.openl2page(parseInt(data_l2[1].split('/')[2]), data_l2[0])} key={`l2_exams${idx_l2}`}>
                                                            <Card.Body className="l1_card_body">
                                                                <div className="row">
                                                                    <div className="col-2 l2_data_cards_img_container">
                                                                        <img className="text-center l2_data_cards_img" loading='lazy' src={`${BASE_URL}${data_l2[3]}`} alt='img'></img>
                                                                    </div>
                                                                    <div className="col-10 d-flex align-items-center">
                                                                        <div className="l2_data_cards_examname">{data_l2[0]}</div>
                                                                    </div>
                                                                </div>
                                                            </Card.Body>
                                                        </Card>
                                                    )
                                                })}
                                            </Accordion.Body>
                                        </Accordion.Item>
                                    )
                                })}
                            </Accordion>
                        </Modal.Body>
                        <div className="add_more_exams_button_bottom_nav">
                            <button className="add_more_examsl0_button">Select an Exam category</button>
                        </div>
                    </Modal>
                    <L2Page ref={this.ref_l2_page} preventautoload={true} />
                </div>
            </div>
        )
    }
}

export default AddMoreExamsScreen2