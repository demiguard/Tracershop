import React, { useState } from "react";
import { Col, Container, FormCheck, FormControl, Row } from "react-bootstrap";
import { CommitIcon } from "~/components/injectable/commit_icon";
import { DeleteButton } from "~/components/injectable/delete_button";
import { TracershopInputGroup } from "~/components/injectable/inputs/tracershop_input_group";
import { Optional } from "~/components/injectable/optional";
import { Option, Select, toOptions } from "~/components/injectable/select";
import { useTracershopState, useWebsocket } from "~/contexts/tracer_shop_context";
import { Printer } from "~/dataclasses/dataclasses";
import { cssCenter } from "~/lib/styles";
import { nullParser } from "~/lib/formatting";
import { DATA_PRINTER, DATA_SERVER_CONFIG, SUCCESS_STATUS_CRUD, WEBSOCKET_MESSAGE_STATUS } from "~/lib/shared_constants";
import { setStateToEvent, useTSFormState } from "~/lib/state_management";
import { ErrorMonad } from "~/lib/error_handling";
import { parseNegatedRegexText, parseRegexText, parseTextBind, parseWholePositiveNumberBind } from "~/lib/parsing";
import { parseIPInput, parseIPInputBind } from "~/lib/user_input";

const HEADER_PRINTER_NAME = "printer navn"
const HEADER_PRINTER_IP = "printer ip"
const HEADER_PRINTER_PORT = "printer port"

type PrinterRowProps = {
  printer : Printer
}

/**
 *
 * @param {object} props
 * @param {Printer} props.printer
 * @returns
 */
function PrinterRow({
  printer
} : PrinterRowProps){
  const state = useTracershopState();
  const {
    value : displayPrinterName,
    setValue : setDisplayPrinterName,
    error : errorPrinterName,
    setError : setErrorPrinterName
  } = useTSFormState(printer.name);

  const {
    value : displayPrinterIP,
    setValue : setDisplayPrinterIP,
    error : errorPrinterIP,
    setError : setErrorPrinterIP
  } = useTSFormState(printer.ip)

  const {
    value : displayPrinterPort,
    setValue : setDisplayPrinterPort,
    error : errorPrinterPort,
    setError : setErrorPrinterPort
  } = useTSFormState(printer.port)

  const [isLabelPrinter, setIsLabelPrinter] = useState(printer.label_printer);

  const server_config = state.server_config.get(1);
  const is_active_printer = printer.id === server_config.active_label_printer || printer.id === server_config.active_printer;
  const creating = printer.id === -1;
  const showCreateButton = Boolean(creating && displayPrinterName && displayPrinterIP && displayPrinterPort);


  function validate(){
    const m = new ErrorMonad();

    m.bind(parseNegatedRegexText(
      displayPrinterName,
      HEADER_PRINTER_NAME,
      3, 32,
      new RegExp("[^a-zA-Z0-9æøåÆØÅ\-]+"),
      "Du kan kun bruge a-å og tal i navnet"
    ));
    m.bind(parseIPInputBind(displayPrinterIP, HEADER_PRINTER_IP));
    m.bind(parseWholePositiveNumberBind(displayPrinterPort, HEADER_PRINTER_PORT));

    if (m.registerErrors({
      [HEADER_PRINTER_NAME] : setErrorPrinterName,
      [HEADER_PRINTER_IP] : setErrorPrinterIP,
      [HEADER_PRINTER_PORT] : setErrorPrinterPort
    })) {
      return [false, {}];
    }

    return [true, {
      name : m.get_value(HEADER_PRINTER_NAME),
      ip : m.get_value(HEADER_PRINTER_IP),
      port : m.get_value(HEADER_PRINTER_PORT),
      label_printer : isLabelPrinter
    }];
  }

  function creationCallback(message){
    if(message[WEBSOCKET_MESSAGE_STATUS] === SUCCESS_STATUS_CRUD.SUCCESS){
      setDisplayPrinterName("")
      setDisplayPrinterIP("")
      setDisplayPrinterPort("")
    } else if(message[WEBSOCKET_MESSAGE_STATUS] === SUCCESS_STATUS_CRUD.CONSTRAINTS_VIOLATED) {
      setErrorPrinterName("Der findes allerede en printer med det navn");
    } else {
      // This is a violation of single source of truth...
      const illegalRegex = new RegExp("[^a-zA-Z0-9æøåÆØÅ\-]+");
      const illegalCharactersArray = illegalRegex.exec(displayPrinterName)

      if(illegalCharactersArray !== null){
        setErrorPrinterName(`Navnet indeholder ulovlige bogstaver: ${illegalCharactersArray.join(", ")}`);
      }
    }
  }


  return (<Row>
    <Col>
      <Optional exists={creating} alternative={<div>{printer.name}</div>}>
        <TracershopInputGroup error={errorPrinterName}>
          <FormControl
            value={displayPrinterName}
            onChange={setStateToEvent({
              stateFunction : setDisplayPrinterName,
              errorFunction : setErrorPrinterName
            })}
          />
        </TracershopInputGroup>
      </Optional>
    </Col>
    <Col>
      <Optional exists={creating} alternative={<div>{printer.ip}</div>}>
        <TracershopInputGroup error={errorPrinterIP}>
          <FormControl
            value={displayPrinterIP}
            onChange={setStateToEvent({
              stateFunction : setDisplayPrinterIP,
              errorFunction : setErrorPrinterIP
            })}
          />
        </TracershopInputGroup>
      </Optional>
    </Col>
    <Col>
      <Optional exists={creating} alternative={<div>{printer.port}</div>}>
        <TracershopInputGroup error={errorPrinterPort}>
        <FormControl
          value={displayPrinterPort}
          onChange={setStateToEvent({
            stateFunction : setDisplayPrinterPort,
            errorFunction : setErrorPrinterPort
          })}
        />
        </TracershopInputGroup>
      </Optional>
    </Col>
    <Col style={cssCenter}>
      <FormCheck
        checked={isLabelPrinter}
        disabled={!creating}
        readOnly={!creating}
        onClick={() => setIsLabelPrinter(old => !old)}
    />
    </Col>
    <Col>
      <Row>
        <Col>
          <Optional exists={showCreateButton}>
            <CommitIcon
              validate={validate}
              temp_object={printer}
              object_type={DATA_PRINTER}
              callback={creationCallback}
            />
          </Optional>
          <Optional exists={!is_active_printer && !creating}>
            <DeleteButton object={printer} object_type={DATA_PRINTER}/>
          </Optional>
        </Col>
      </Row>
    </Col>
  </Row>);
}



export function PrinterOverviewPage(){
  const state = useTracershopState();
  const websocket = useWebsocket();

  const server_config = state.server_config.get(1);

  const printerRows = [];
  for(const printer of state.printer.values()){
    printerRows.push(
      <PrinterRow
        key={printer.id}
        printer={printer}
      />);
  }

  function changeActiveLabelPrinter(event){
    const target = event.target.value === "-1" ? null : Number(event.target.value);

    websocket.sendEditModels(DATA_SERVER_CONFIG, {
      ...server_config,
      active_label_printer : target
    });
  }

  function changeActivePrinter(event){
    const target = event.target.value === "-1" ? null : Number(event.target.value);

    websocket.sendEditModels(DATA_SERVER_CONFIG, {
      ...server_config,
      active_printer : target
    });
  }

  printerRows.push(<PrinterRow
    key={-1}
    printer={new Printer(-1, "", "", "", "")}
  />);

  const label_printers = toOptions([...state.printer.values()].filter(
    (printer) => printer.label_printer
  ));
  label_printers.unshift(new Option("-1", "Ingen valgt"))

  const normal_printers = toOptions([...state.printer.values()].filter(
    (printer) => !printer.label_printer
  ))
  normal_printers.unshift(new Option("-1", "Ingen valgt"))


  return <Container>
    <Row>
      <Col>
        <TracershopInputGroup label={"Aktiv label printer"}>
          <Select
            options={label_printers}
            value={nullParser(server_config.active_label_printer)}
            onChange={changeActiveLabelPrinter}
          />
        </TracershopInputGroup>
      </Col>
      <Col>
        <TracershopInputGroup label={"Føgleseddel printer"}>
          <Select
            options={normal_printers}
            value={nullParser(server_config.active_printer)}
            onChange={changeActivePrinter}
          />
        </TracershopInputGroup>
      </Col>
    </Row>
    <Row>
      <Col>Navn</Col>
      <Col>Ip addresse</Col>
      <Col>Port</Col>
      <Col>Label printer</Col>
      <Col></Col>
    </Row>
    {printerRows}
  </Container>
}